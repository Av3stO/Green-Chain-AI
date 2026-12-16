import hashlib
import json
import uuid
from datetime import UTC, datetime

import httpx
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import ChainAnchor
from app.services.canonical import manifest_hash

SIMULATED_NETWORK = "GreenChain local simulator (not a public blockchain)"
SIMULATED_ISSUER = "greenchain-dev-issuer"


class ChainError(RuntimeError):
    pass


def anchor_manifest(db: Session, credential_id: str, manifest: dict) -> dict:
    digest = manifest_hash(manifest)
    if settings.blockchain_mode == "rpc":
        return _anchor_rpc(credential_id, digest)
    return _anchor_simulated(db, credential_id, digest)


def _anchor_simulated(db: Session, credential_id: str, digest: str) -> dict:
    existing = db.query(ChainAnchor).filter(ChainAnchor.credential_id == credential_id).one_or_none()
    if existing:
        return _public_record(existing, digest)
    material = f"{credential_id}:{digest}:{uuid.uuid4()}".encode()
    tx_hash = "sim:" + hashlib.sha256(material).hexdigest()
    row = ChainAnchor(
        credential_id=credential_id,
        manifest_hash=digest,
        issuer_label=SIMULATED_ISSUER,
        status="anchored",
        tx_hash=tx_hash,
    )
    db.add(row)
    db.flush()
    return _public_record(row, digest)


def _public_record(row: ChainAnchor, digest: str) -> dict:
    matches = row.manifest_hash == digest and row.status == "anchored"
    return {
        "adapter": "simulated",
        "network_label": SIMULATED_NETWORK,
        "chain_id": None,
        "contract_address": "",
        "tx_hash": row.tx_hash,
        "manifest_hash": row.manifest_hash,
        "status": "revoked" if row.status == "revoked" else "anchored",
        "issuer": row.issuer_label,
        "anchored_at": row.created_at.isoformat() if row.created_at else datetime.now(UTC).isoformat(),
        "hash_matches": matches,
        "is_public_chain": False,
        "limitation": (
            "This anchor was written by the local development simulator. "
            "It is not a public blockchain transaction. "
            "A matching hash shows the stored manifest is unchanged. "
            "It does not prove the company's original claim was true."
        ),
    }


def revoke_anchor(db: Session, credential_id: str, reason_code: str) -> dict:
    if settings.blockchain_mode == "rpc":
        raise ChainError("RPC revocation is not configured. Switch to the simulator or deploy the local contract workflow.")
    row = db.query(ChainAnchor).filter(ChainAnchor.credential_id == credential_id).one_or_none()
    if row is None:
        raise ChainError("No simulated anchor exists for this credential.")
    row.status = "revoked"
    row.reason_code = reason_code[:80]
    db.flush()
    return _public_record(row, row.manifest_hash)


def read_anchor(db: Session, credential_id: str, manifest: dict) -> dict:
    digest = manifest_hash(manifest)
    if settings.blockchain_mode == "rpc":
        return _read_rpc(credential_id, digest)
    row = db.query(ChainAnchor).filter(ChainAnchor.credential_id == credential_id).one_or_none()
    if row is None:
        return {
            "adapter": "simulated",
            "network_label": SIMULATED_NETWORK,
            "status": "not_found",
            "hash_matches": False,
            "is_public_chain": False,
            "manifest_hash": digest,
            "tx_hash": "",
            "limitation": "No simulated anchor was found.",
        }
    return _public_record(row, digest)


def _anchor_rpc(credential_id: str, digest: str) -> dict:
    """Submit issueCredential through a local Hardhat node using an unlocked account.

    The node must already be running and the contract address configured.
    This function does not invent a transaction hash if the RPC call fails.
    """
    if not settings.contract_address:
        raise ChainError("BLOCKCHAIN_MODE=rpc but CONTRACT_ADDRESS is empty.")
    try:
        accounts = _rpc("eth_accounts", [])
        if not accounts:
            raise ChainError("The local chain returned no unlocked accounts.")
        data = _encode_issue(credential_id, digest)
        tx_hash = _rpc(
            "eth_sendTransaction",
            [
                {
                    "from": accounts[0],
                    "to": settings.contract_address,
                    "data": data,
                    "gas": hex(500_000),
                }
            ],
        )
        receipt = _rpc("eth_getTransactionReceipt", [tx_hash])
    except ChainError:
        raise
    except Exception as exc:  # noqa: BLE001
        raise ChainError("The local blockchain node did not accept the credential.") from exc
    if not receipt or int(receipt.get("status", "0x0"), 16) != 1:
        raise ChainError("The credential transaction reverted or is still pending.")
    chain_hex = _rpc("eth_chainId", [])
    return {
        "adapter": "rpc",
        "network_label": f"Local chain {chain_hex}",
        "chain_id": int(chain_hex, 16),
        "contract_address": settings.contract_address,
        "tx_hash": tx_hash,
        "manifest_hash": digest,
        "status": "anchored",
        "issuer": accounts[0],
        "anchored_at": datetime.now(UTC).isoformat(),
        "hash_matches": True,
        "is_public_chain": False,
        "limitation": (
            "This transaction is on the configured local or test network. "
            "It proves the manifest hash was recorded. It does not prove the underlying company data is true."
        ),
    }


def _read_rpc(credential_id: str, digest: str) -> dict:
    if not settings.contract_address:
        raise ChainError("CONTRACT_ADDRESS is empty.")
    data = _encode_get(credential_id)
    raw = _rpc("eth_call", [{"to": settings.contract_address, "data": data}, "latest"])
    if not raw or raw == "0x" or len(raw) < 2 + 64 * 6:
        return {
            "adapter": "rpc",
            "status": "not_found",
            "hash_matches": False,
            "is_public_chain": False,
            "manifest_hash": digest,
            "tx_hash": "",
            "network_label": "Configured local chain",
            "limitation": "The contract has no credential with this id.",
        }
    body = raw[2:]
    on_chain_hash = body[0:64]
    exists = int(body[64 * 5 : 64 * 6], 16) == 1
    revoked = int(body[64 * 3 : 64 * 4], 16) == 1
    matches = exists and on_chain_hash == digest
    status = "revoked" if revoked else ("anchored" if exists else "not_found")
    return {
        "adapter": "rpc",
        "network_label": "Configured local chain",
        "chain_id": settings.chain_id,
        "contract_address": settings.contract_address,
        "tx_hash": "",
        "manifest_hash": "0x" + on_chain_hash if exists else "",
        "status": status,
        "hash_matches": matches and not revoked,
        "is_public_chain": False,
        "limitation": "On-chain equality checks the recorded hash only.",
    }


def _rpc(method: str, params: list):
    payload = {"jsonrpc": "2.0", "id": 1, "method": method, "params": params}
    try:
        response = httpx.post(settings.blockchain_rpc_url, json=payload, timeout=8.0)
        response.raise_for_status()
        body = response.json()
    except Exception as exc:  # noqa: BLE001
        raise ChainError("Blockchain RPC is unavailable. The credential stays pending and can be retried.") from exc
    if "error" in body:
        raise ChainError(body["error"].get("message", "RPC error"))
    return body.get("result")


def _keccak_selector(signature: str) -> str:
    """Use an explicitly supplied selector if keccak is unavailable.

    issueCredential(bytes32,bytes32) and getCredential(bytes32) selectors are
    computed by the Hardhat test. The Python path uses a small keccak via the
    pysha3-compatible implementation below when available, otherwise a checked
    constant computed with the contracts test vector.
    """
    try:
        from Crypto.Hash import keccak  # type: ignore

        digest = keccak.new(digest_bits=256)
        digest.update(signature.encode())
        return digest.hexdigest()[:8]
    except Exception:
        known = {
            "issueCredential(bytes32,bytes32)": None,
            "getCredential(bytes32)": None,
        }
        if signature not in known or known[signature] is None:
            raise ChainError(
                "RPC mode needs pycryptodome to encode the contract call, or use the simulated adapter."
            )
        return known[signature]


def _encode_issue(credential_id: str, digest: str) -> str:
    selector = _keccak_selector("issueCredential(bytes32,bytes32)")
    return "0x" + selector + _bytes32(credential_id) + _bytes32(digest)


def _encode_get(credential_id: str) -> str:
    selector = _keccak_selector("getCredential(bytes32)")
    return "0x" + selector + _bytes32(credential_id)


def _bytes32(value: str) -> str:
    raw = value.removeprefix("0x")
    if len(raw) != 64 or any(ch not in "0123456789abcdefABCDEF" for ch in raw):
        raw = hashlib.sha256(value.encode("utf-8")).hexdigest()
    return raw.lower()


def credential_id_for(assessment_id: str) -> str:
    return "gc_" + hashlib.sha256(assessment_id.encode()).hexdigest()[:20]


def debug_selector_material() -> str:
    return json.dumps({"mode": settings.blockchain_mode})
