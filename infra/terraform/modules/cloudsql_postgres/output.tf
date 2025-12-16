output "instance_name" {
  value       = google_sql_database_instance.instance.name
  description = "Name of the SQL instance"
}

output "connection_name" {
  value       = google_sql_database_instance.instance.connection_name
  description = "Connection string for the database instance"
}

output "postgres_password" {
  value       = random_password.postgres_password.result
  description = "Password of the postgres user"
  sensitive   = true
}

output "pgreadonly_password" {
  value       = random_password.pgreadonly_password.result
  description = "Password of the pgreadonly user"
  sensitive   = true
}
