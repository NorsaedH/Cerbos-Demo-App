variable "organization_id" {
  type    = string
  default = "784173052436"
}


variable "billing_account" {
  type    = string
  default = "011A44-7200C7-66B86D"
}


variable "cerbos_hub_client_id" {
  type      = string
  sensitive = true

}
variable "cerbos_hub_client_secret" {
  type      = string
  sensitive = true
}

variable "cerbos_hub_tenant_store_client_id" {
  type      = string
  sensitive = true
}
variable "cerbos_hub_tenant_store_client_secret" {
  type      = string
  sensitive = true
}

variable "openai_key" {
  type      = string
  sensitive = true
}

variable "keycloak_root_username" {
  type      = string
  sensitive = true
}
variable "keycloak_root_password" {
  type      = string
  sensitive = true
}

