locals {
  secrets = {
    for secret in var.secrets : secret.id => secret
  }

  secret_versions = nonsensitive(toset([for secret in var.secrets : secret.id if secret.data != null]))

  secret_accessors = merge([
    for secret in var.secrets : {
      for accessor in secret.accessors : "${secret.id}-accessor-${accessor}" => {
        secret_id = secret.id
        member    = accessor
      }
    }
  ]...)
}

resource "google_secret_manager_secret" "secrets" {
  for_each = local.secrets

  secret_id = each.value.id

  labels = {
    environment = var.environment
    group       = each.value.group
  }

  replication {
    user_managed {
      replicas {
        location = var.region
      }
    }
  }
}

resource "google_secret_manager_secret_version" "secrets" {
  for_each = local.secret_versions

  secret      = google_secret_manager_secret.secrets[each.key].id
  secret_data = local.secrets[each.key].data

}

resource "google_secret_manager_secret_iam_member" "secret_accessor" {
  for_each = local.secret_accessors

  project   = google_secret_manager_secret.secrets[each.value.secret_id].project
  secret_id = google_secret_manager_secret.secrets[each.value.secret_id].secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = each.value.member
}
