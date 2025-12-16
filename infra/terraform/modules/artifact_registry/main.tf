locals {
  registry_roles = flatten([
    for i, user in var.registry_users : [
      for j, role in user.roles : {
        key    = "${user.member}-${role}"
        member = user.member
        role   = role
      }
    ]
  ])
}

resource "google_project_service" "apis" {
  for_each = toset(["artifactregistry.googleapis.com", "iamcredentials.googleapis.com"])

  project = var.project_id
  service = each.key
}

resource "google_artifact_registry_repository" "demos" {
  location      = var.region
  repository_id = "demos"
  description   = "Demos container repo"
  format        = "DOCKER"

  docker_config {
    immutable_tags = var.immutable_tags
  }

  depends_on = [google_project_service.apis["artifactregistry.googleapis.com"]]
}

resource "google_artifact_registry_repository_iam_member" "gar_users" {
  for_each = {
    for index, user_role in local.registry_roles : user_role.key => user_role
  }

  project    = google_artifact_registry_repository.demos.project
  location   = google_artifact_registry_repository.demos.location
  repository = google_artifact_registry_repository.demos.name
  role       = each.value.role
  member     = each.value.member
}

