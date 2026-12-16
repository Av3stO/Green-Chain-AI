# GreenChain AI — Database Schema (`backend/app/models.py`)

**Engine:** SQLAlchemy 2.0 ORM (`sqlite:///backend/greenchain.db` in development; configurable via `DATABASE_URL`).

## Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--o| companies : owns
    users ||--o| investor_profiles : owns
    users ||--o| partner_profiles : owns
    companies ||--o{ company_members : has
    companies ||--o{ reporting_periods : tracks
    reporting_periods ||--o{ sustainability_metrics : contains
    companies ||--o{ documents : uploads
    documents ||--o{ extracted_fields : produces
    companies ||--o{ assessments : runs
    assessments ||--o{ assessment_flags : flags
    assessments ||--o{ recommendations : generates
    assessments ||--o| verification_cases : reviewed_in
    verification_cases ||--o{ review_events : logs
    assessments ||--o| credentials : issues
    credentials ||--o| chain_anchors : anchors
    companies ||--o{ partnership_requests : sends
    partner_profiles ||--o{ partnership_requests : receives
    companies ||--|| eco_wallets : has
    companies ||--o{ eco_transactions : records
    companies ||--o{ eco_reward_activities : claims
    companies ||--o{ eco_redemptions : redeems
    eco_utilities ||--o{ eco_redemptions : redeemed_for
```

## Tables (33 Models)

1. **`users`**: `id` (PK, String 36), `name`, `email` (unique, indexed), `password_hash`, `role` (`sme|reviewer|investor|partner|admin`), `status` (`active|pending_approval|suspended`), `preferred_language` (`en`), `email_verified` (Bool), `reset_token_hash`, `reset_expires_at`, `profile_meta` (JSON), `created_at`.
2. **`companies`**: `id` (PK), `owner_user_id` (FK `users.id`), `name`, `sector`, `country`, `state`, `city`, `employee_band`, `website`, `description`, `year_established`, `contact_name`, `contact_email`, `contact_phone`, `visibility`, `passport_enabled`, `share_category_scores`, `consent_investor_contact`, `is_demo`, `targets_defined`, `target_description`, `project_title`, `project_description`, `expected_outcome`, `funding_need_min`, `funding_need_max`, `funding_currency`, `impact_themes` (JSON).
3. **`company_members`**: `id` (PK), `company_id` (FK), `user_id` (FK), `permission`.
4. **`reporting_periods`**: `id` (PK), `company_id` (FK), `label`, `start_date`, `end_date`, `baseline_year`, `status`.
5. **`sustainability_metrics`**: `id` (PK), `reporting_period_id` (FK), `metric_key`, `value`, `value_text`, `unit`, `normalized_value`, `normalized_unit`, `source_type`, `confirmation_status`, `is_missing`, `evidence_document_id`, `updated_at`. Unique `(reporting_period_id, metric_key)`.
6. **`documents`**: `id` (PK), `company_id` (FK), `reporting_period_id` (FK), `filename`, `mime_type`, `size_bytes`, `sha256_hash`, `storage_path`, `document_type`, `status`, `is_demo`, `created_at`.
7. **`extracted_fields`**: `id` (PK), `document_id` (FK), `field_key`, `value_raw`, `value_num`, `unit`, `period_label`, `source_page`, `confidence`, `extraction_mode`, `confirmation_status`.
8. **`evidence_links`**: `id` (PK), `company_id` (FK), `metric_id` (FK), `document_id` (FK), `note`, `created_at`.
9. **`assessments`**: `id` (PK), `company_id` (FK), `reporting_period_id` (FK), `formula_version`, `overall_score`, `environmental_score`, `social_score`, `governance_score`, `data_completeness`, `evidence_coverage`, `finance_readiness`, `status`, `breakdown_json` (JSON), `submitted_at`, `created_at`.
10. **`assessment_flags`**: `id` (PK), `assessment_id` (FK), `flag_code`, `severity`, `message`, `resolved`.
11. **`recommendations`**: `id` (PK), `assessment_id` (FK), `title`, `problem`, `suggested_action`, `why_it_matters`, `priority`, `timeframe`, `metric_to_track`, `status`, `expert_recommended`, `source`.
12. **`verification_cases`**: `id` (PK), `assessment_id` (FK, unique), `reviewer_user_id` (FK), `status`, `comment`, `updated_at`.
13. **`review_events`**: `id` (PK), `case_id` (FK), `actor_user_id` (FK), `decision`, `comment`, `created_at`.
14. **`credentials`**: `id` (PK), `credential_id` (unique), `company_id` (FK), `assessment_id` (FK, unique), `manifest_json` (JSON), `manifest_hash`, `status`, `tx_hash`, `network_label`, `contract_address`, `issued_at`.
15. **`investor_profiles`**: `id` (PK), `user_id` (FK, unique), `organization_name`, `investor_type`, `sectors` (JSON), `geographies` (JSON), `min_ticket`, `max_ticket`, `currency`, `impact_themes` (JSON), `min_esg_score`, `min_verification`, `contact_email`.
16. **`finance_opportunities`**: `id` (PK), `title`, `provider`, `opportunity_type`, `sectors` (JSON), `geographies` (JSON), `min_amount`, `max_amount`, `currency`, `min_esg_score`, `min_readiness_score`, `summary`, `requirements` (JSON), `is_demo`.
17. **`match_records`**: `id` (PK), `investor_user_id` (FK), `company_id` (FK), `score`, `breakdown_json` (JSON), `reasons_json` (JSON), `created_at`.
18. **`shortlist_items`**: `id` (PK), `investor_user_id` (FK), `company_id` (FK), `created_at`. Unique `(investor_user_id, company_id)`.
19. **`interest_requests`**: `id` (PK), `investor_user_id` (FK), `company_id` (FK), `message`, `status`, `created_at`.
20. **`agent_runs`**: `id` (PK), `company_id` (FK), `agent_name`, `mode`, `model_label`, `status`, `input_summary`, `output_summary`, `duration_ms`, `created_at`.
21. **`notifications`**: `id` (PK), `user_id` (FK), `kind`, `title`, `body`, `read_at`, `created_at`.
22. **`audit_logs`**: `id` (PK), `actor_user_id` (FK), `action`, `entity_type`, `entity_id`, `detail_json` (JSON), `created_at`.
23. **`chain_anchors`**: `id` (PK), `credential_id` (unique), `manifest_hash`, `issuer_label`, `status`, `tx_hash`, `reason_code`, `created_at`.
24. **`partner_profiles`**: `id` (PK), `user_id` (FK), `name`, `logo_initials`, `description`, `category`, `services` (JSON), `expertise` (JSON), `location`, `contact_email`, `website`, `opportunities` (JSON), `verification_status`, `verification_note`, `is_available`, `is_demo`, `created_at`, `updated_at`.
25. **`partnership_requests`**: `id` (PK), `company_id` (FK), `partner_id` (FK), `requirements`, `proposal_note`, `status`, `created_at`, `updated_at`.
26. **`eco_rules`**: `id` (PK), `activity_key` (unique), `category`, `title`, `description`, `reward_amount`, `max_per_period`, `eligibility_condition`, `requires_verification`, `enabled`, `updated_at`.
27. **`eco_wallets`**: `id` (PK), `company_id` (FK, unique), `wallet_address`, `balance`, `total_earned`, `total_redeemed`, `pending_rewards`, `is_demo`, `updated_at`.
28. **`eco_transactions`**: `id` (PK), `company_id` (FK), `activity_key`, `unique_ref`, `tx_type`, `amount`, `status`, `tx_hash`, `network_label`, `note`, `is_demo`, `created_at`. Unique `(company_id, activity_key, unique_ref)`.
29. **`eco_reward_activities`**: `id` (PK), `company_id` (FK), `user_id` (FK), `activity_key`, `category`, `title`, `evidence_ref`, `note`, `verification_status`, `reward_amount`, `approved_by` (FK), `approved_at`, `tx_id` (FK), `tx_hash`, `created_at`. Unique `(company_id, activity_key, evidence_ref)`.
30. **`eco_utilities`**: `id` (PK), `title`, `description`, `category`, `cost_tokens`, `eligibility_requirement`, `stock_remaining`, `status`, `is_demo`.
31. **`eco_redemptions`**: `id` (PK), `company_id` (FK), `user_id` (FK), `utility_id` (FK), `utility_title`, `category`, `cost_tokens`, `status`, `tx_id` (FK), `voucher_code`, `created_at`.
32. **`contact_submissions`**: `id` (PK), `name`, `email`, `organization`, `topic`, `message`, `status`, `created_at`.
33. **`blog_posts`**: `id` (PK), `slug` (unique), `title`, `excerpt`, `content`, `category`, `author_name`, `read_minutes`, `published`, `created_at`.
