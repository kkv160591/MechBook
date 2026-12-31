# Maestro end-to-end tests

These Android emulator flows exercise authentication validation, dashboard and
report navigation, job filters and validation, customer/inventory/service/
worker creation, settings routes, worker permissions, and the test-card
subscription checkout. The run also updates and deletes its own inventory
fixture, exercises job status transitions and invoice generation, saves the
current local settings, and runs a manual local backup. It creates uniquely
named records in local DynamoDB; it does not clear or overwrite existing
records.

## Local-only setup

Requirements: Docker, AWS CLI, Node dependencies installed in both projects,
Android SDK/emulator, and the Maestro CLI.

1. Start the local database from `backend`:

   ```powershell
   docker compose up -d dynamodb
   .\scripts\create-tables.bat
   ```

2. Start the backend from `backend`:

   ```powershell
   npm run maestro:local
   ```

   This command refuses production mode, non-loopback DynamoDB endpoints, or
   non-test Razorpay credentials. It sets a runtime local-only guard and binds
   the API to `127.0.0.1`.

3. Start/build the Android app from `mobile` in a second terminal:

   ```powershell
   npm run maestro:local -- start
   ```

   The script overrides the app API URL to the Android emulator's host alias
   (`10.0.2.2`) and checks that the local backend and database are reachable.

4. Register an owner account against this local backend if one does not already
   exist, then run the main flows from another `mobile` terminal:

   ```powershell
   npm run maestro:local -- test -Phone 9876543210 -Pin 1234
   ```

   Use your local test owner's valid 10-digit phone and 4-digit PIN. The script
   checks the backend identity and local/test configuration before Maestro
   starts.

The scripts do not reset DynamoDB or delete user data. Use a dedicated local
test garage. Test-created customer, inventory, service, and worker records are named with a
run ID.

## Payment test

The payment flow is opt-in and assumes the local test garage is on the Free
plan:

```powershell
npm run maestro:local -- test -Phone 9876543210 -Pin 1234 -IncludePayment
```

It submits the supplied Razorpay test card (`4100 2800 0000 1007`) with CVV
`123` and expiry `12/30`. Payment checkout necessarily contacts Razorpay's
**test** gateway; the backend subscription/payment records remain in local
DynamoDB. The local-only scripts reject live Razorpay keys and remote database
endpoints. Do not replace the test key with a live key.

## Current flow coverage

| Flow | Coverage |
| --- | --- |
| `auth-validation.yaml` | Empty and malformed login validation; register and forgot-PIN routes; empty OTP-request validation |
| `owner-regression.yaml` | Dashboard/reports/notifications, job filters and create validation; customer, inventory, service and worker creation; settings saves, manual backup, login history, plan/billing-cycle/features |
| `inventory-crud.yaml` | Edit and delete the uniquely named inventory fixture created by the owner flow |
| `job-lifecycle.yaml` | Search for the uniquely named job, progress it through In Progress, Waiting for Parts, Ready and Completed, then open its invoice |
| `worker-permissions.yaml` | Worker login and role-specific tab/settings visibility |
| `payment-test-card.yaml` | Test-mode plan order, card checkout and payment verification |

The flows use the English locale. Successful PIN recovery/OTP reset still needs
a local OTP delivery/test-code fixture. OS share/print chooser behavior varies
by Android image and must be validated on the target emulator/device. The
regression does not yet exercise every optional form field or every settings
combination; add cases with dedicated local fixtures before treating it as
release certification.
