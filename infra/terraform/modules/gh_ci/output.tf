output "wif_provider_name" {
  value = module.oidc.provider_name
}

output "wif_sa_email" {
  value = google_service_account.sa.email
}

output "gh_sa_member" {
  value = google_service_account.sa.member
}
