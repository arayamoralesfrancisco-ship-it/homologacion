-- Acelera los límites de intentos por conexión (inicio de sesión y recuperar contraseña).
CREATE INDEX "audit_logs_action_ip_created_at_idx" ON "audit_logs"("action", "ip", "created_at");
