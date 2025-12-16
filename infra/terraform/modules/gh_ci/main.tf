locals {
  environment_upper  = upper(var.environment)
  service_account_id = "${var.environment}-gh-actions"
}

resource "google_service_account" "sa" {
  account_id = local.service_account_id
}

resource "google_project_iam_member" "cloud_run_admin" {
  project = var.project_id
  role    = "roles/run.admin"
  member  = "serviceAccount:${google_service_account.sa.email}"
}

resource "google_project_iam_member" "sa_act_as" {
  project = var.project_id
  role    = "roles/iam.serviceAccountUser"
  member  = "serviceAccount:${google_service_account.sa.email}"
}



module "oidc" {
  source              = "terraform-google-modules/github-actions-runners/google//modules/gh-oidc"
  project_id          = var.project_id
  pool_id             = "gh-actions-pool"
  provider_id         = "github"
  attribute_condition = "assertion.repository_owner==\"cerbos\""
  sa_mapping = {
    "${var.environment}-gh-actions" = {
      sa_name   = google_service_account.sa.name
      attribute = "attribute.repository/${var.github_owner}/${var.github_repo}"
    }
  }
}

resource "github_actions_secret" "wif_sa" {
  repository      = var.github_repo
  secret_name     = "${local.environment_upper}_SERVICE_ACCOUNT"
  plaintext_value = google_service_account.sa.email
}

resource "github_actions_secret" "wif_provider" {
  repository      = var.github_repo
  secret_name     = "${local.environment_upper}_WIF_PROVIDER"
  plaintext_value = module.oidc.provider_name
}
