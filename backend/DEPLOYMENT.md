# Backend deployment notes

The backend requires `JWT_SECRET` to be set; startup fails if it is missing.

Login throttling allows at most five failed PIN attempts per phone number in a
15-minute window. Configure `AUTH_RATE_LIMIT_TABLE_NAME` if the table is not
named `AuthRateLimits`. The table must use a string partition key named
`rateLimitKey` and enable DynamoDB TTL on the numeric `expiresAt` attribute.
`scripts/create-tables.bat` provisions the table and TTL for local DynamoDB.

The Lambda execution role needs `dynamodb:GetItem`, `dynamodb:UpdateItem`, and
`dynamodb:DeleteItem` permissions on the rate-limit table. Provision the table
and permissions before deploying this version.

The API permits requests without a browser `Origin` header (native mobile).
For local development, non-production backend runs also allow HTTP origins on
`localhost`, `127.0.0.1`, and `::1`. Set the mobile app's
`EXPO_PUBLIC_API_URL=http://localhost:3001` to use the local backend from a
browser on the same machine.

For a deployed browser app, set `CORS_ORIGINS` to a comma-separated list of
exact trusted origins (including scheme and port, if any). Localhost origins
are not implicitly allowed by Lambda or production deployments.

PIN-recovery SMS delivery is not configured. The endpoint returns `503` without
looking up the phone number unless local OTP logging is explicitly enabled with
`ENABLE_DEV_OTP_LOGGING=true`; this flag is ignored in production and Lambda.
Set `NODE_ENV=production` in deployed environments. OTPs are never logged in
production. Configure an SMS provider before enabling PIN recovery.
