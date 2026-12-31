# Reliability Module

This module extends the existing Sydney serverless CRUD application. It is isolated on `feature/reliability-module`; the `main` branch is unchanged.

## Included

- Browser-side retry controller: up to three attempts for GET/HEAD/OPTIONS and requests carrying an idempotency key.
- Circuit breaker: opens after three consecutive final request failures, waits 15 seconds, then allows a half-open recovery probe.
- Failure simulator: arms one synthetic HTTP 503 or timeout failure for the next API request. It does not stop or alter AWS resources.
- Reliability Center: browser-session request totals, successful/failed requests, retries, average/last latency, breaker state and recent request activity.
- Settings cleanup: removed editable secondary-region URL and DynamoDB table-name fields. The deployment endpoint and table are shown as fixed deployment facts.
- Backend POST idempotency: DynamoDB transaction writes the idempotency marker and record together. A replay with the same key and payload returns the original record; reusing a key with a different payload returns HTTP 409. Internal idempotency items are excluded from the records list.

## Important scope

The current AWS deployment is in Sydney only. The circuit breaker protects requests from the browser to the configured API endpoint; it does not provide cross-region failover. Reliability metrics shown in the browser are client-side session metrics, not CloudWatch metrics.

## Deploy

1. Review and test this branch before merging.
2. Update the existing Lambda function `multi-region-api-handler` in `ap-southeast-2` with `backend/lambda_function.py`.
3. Deploy the frontend files `frontend/index.html`, `frontend/styles.css`, `frontend/app.js`, `frontend/config.js`, and the new `frontend/reliability.js` to the existing S3 website bucket. Keep the existing `config.js` endpoint values.
4. Open the S3 website and test CRUD, then open Reliability Center. Arm a 503 failure and run a test request; the retry should recover. Test the timeout simulator similarly.
5. Test duplicate POST behaviour by sending the same `Idempotency-Key` and identical JSON body twice; the second response should return the original item rather than create another record.

## CloudWatch

Lambda automatically sends execution logs to the log group `/aws/lambda/multi-region-api-handler` when its execution role has the standard logging permissions. Inspect recent log streams in CloudWatch Logs. The browser dashboard does not claim to be a CloudWatch dashboard. CloudWatch alarms and custom metrics can be configured separately after deployment.

## Cost and safety

No new AWS service or region is created by these code changes. DynamoDB transactions add a small amount of write work for POST requests. Review AWS usage and CloudWatch retention before enabling additional paid monitoring features.
