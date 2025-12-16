variable "environment" {
  type = string
}

variable "project_id" {
  type = string
}

variable "region" {
  type = string
}

variable "secrets" {
  type = list(object({
    id        = string
    group     = string
    data      = optional(string)
    accessors = optional(set(string), [])
  }))
}
