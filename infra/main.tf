# Cloudflare reads CLOUDFLARE_API_TOKEN from the environment.
# The token needs: Account → D1 → Edit.
provider "cloudflare" {}

variable "account_id" {
  description = "Cloudflare account ID."
  type        = string

  validation {
    condition     = can(regex("^[0-9a-f]{32}$", var.account_id))
    error_message = "account_id must be a 32-character hex ID."
  }
}

variable "location_hint" {
  description = "Where D1 places the primary database: wnam, enam, weur, eeur, apac or oc."
  type        = string
  default     = "apac"

  validation {
    condition     = contains(["wnam", "enam", "weur", "eeur", "apac", "oc"], var.location_hint)
    error_message = "location_hint must be one of wnam, enam, weur, eeur, apac, oc."
  }
}

# Saved quizzes. The schema itself is applied by Wrangler migrations (apps/worker/migrations).
resource "cloudflare_d1_database" "quizzes" {
  account_id            = var.account_id
  name                  = "quiz-battle"
  primary_location_hint = var.location_hint

  read_replication = {
    mode = "disabled"
  }

  lifecycle {
    # Destroying this deletes every saved quiz.
    prevent_destroy = true
    # Cloudflare only uses the hint at creation time.
    ignore_changes = [primary_location_hint]
  }
}

output "d1_database_id" {
  description = "Put this in apps/worker/wrangler.jsonc as database_id."
  value       = cloudflare_d1_database.quizzes.uuid
}
