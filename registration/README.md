# Member registration release

Public page /join; local application 127.0.0.1:3600; PostgreSQL database and role girlsclub. Run as root on VPS: bash registration/deploy.sh. Do not distribute the link until a synthetic end-to-end submission has been verified and removed. Review registration consent and data handling with the owner first.

The first release collects name, email and phone with explicit registration consent. All records are pending_verification. Duplicate email submissions do not overwrite existing records or reveal membership status. No account access, confirmation email, marketing opt-in, or payment is implemented. Spanish default with English switch. In-memory rate limits supplement server-side validation and the honeypot. Credentials stay in /etc/girlsclub/registration.env (root-only); member data never belongs in Git. The existing static homepage and preview routes are preserved.

Next release: email OTP verification, secure sessions, staff authorization, admin dashboard, export, encrypted backups and retention workflow. Configure and test off-server backups before accepting real members. Until then, operators can inspect registration counts with runuser -u postgres -- psql -d girlsclub -c 'SELECT status,count(*) FROM members GROUP BY status;'.
