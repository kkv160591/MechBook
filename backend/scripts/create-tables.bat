aws dynamodb create-table ^
--table-name Garages ^
--attribute-definitions AttributeName=garageId,AttributeType=S ^
--key-schema AttributeName=garageId,KeyType=HASH ^
--billing-mode PAY_PER_REQUEST ^
--endpoint-url http://localhost:8000

aws dynamodb create-table ^
--table-name Workers ^
--attribute-definitions AttributeName=workerId,AttributeType=S ^
--key-schema AttributeName=workerId,KeyType=HASH ^
--billing-mode PAY_PER_REQUEST ^
--endpoint-url http://localhost:8000

aws dynamodb create-table ^
--table-name Customers ^
--attribute-definitions ^
AttributeName=customerId,AttributeType=S ^
--key-schema ^
AttributeName=customerId,KeyType=HASH ^
--billing-mode PAY_PER_REQUEST ^
--endpoint-url http://localhost:8000

aws dynamodb create-table ^
--table-name Inventory ^
--attribute-definitions AttributeName=partId,AttributeType=S ^
--key-schema AttributeName=partId,KeyType=HASH ^
--billing-mode PAY_PER_REQUEST ^
--endpoint-url http://localhost:8000

aws dynamodb create-table ^
--table-name ServiceTypes ^
--attribute-definitions AttributeName=serviceTypeId,AttributeType=S ^
--key-schema AttributeName=serviceTypeId,KeyType=HASH ^
--billing-mode PAY_PER_REQUEST ^
--endpoint-url http://localhost:8000 ^
--region ap-south-1

aws dynamodb create-table ^
--table-name GarageSettings ^
--attribute-definitions ^
AttributeName=garageId,AttributeType=S ^
AttributeName=settingType,AttributeType=S ^
--key-schema ^
AttributeName=garageId,KeyType=HASH ^
AttributeName=settingType,KeyType=RANGE ^
--billing-mode PAY_PER_REQUEST ^
--endpoint-url http://localhost:8000

aws dynamodb create-table ^
--table-name Jobs ^
--attribute-definitions ^
AttributeName=jobId,AttributeType=S ^
--key-schema ^
AttributeName=jobId,KeyType=HASH ^
--billing-mode PAY_PER_REQUEST ^
--endpoint-url http://localhost:8000 ^
--region ap-south-1

aws dynamodb create-table ^
--table-name Subscription ^
--attribute-definitions ^
AttributeName=garageId,AttributeType=S ^
--key-schema ^
AttributeName=garageId,KeyType=HASH ^
--billing-mode PAY_PER_REQUEST ^
--endpoint-url http://localhost:8000 ^
--region ap-south-1

aws dynamodb create-table ^
--table-name PinRecovery ^
--attribute-definitions AttributeName=phone,AttributeType=S ^
--key-schema AttributeName=phone,KeyType=HASH ^
--billing-mode PAY_PER_REQUEST ^
--endpoint-url http://localhost:8000 ^
--region ap-south-1

aws dynamodb create-table ^
--table-name AuthRateLimits ^
--attribute-definitions AttributeName=rateLimitKey,AttributeType=S ^
--key-schema AttributeName=rateLimitKey,KeyType=HASH ^
--billing-mode PAY_PER_REQUEST ^
--endpoint-url http://localhost:8000 ^
--region ap-south-1

aws dynamodb update-time-to-live ^
--table-name AuthRateLimits ^
--time-to-live-specification Enabled=true,AttributeName=expiresAt ^
--endpoint-url http://localhost:8000 ^
--region ap-south-1

aws dynamodb create-table ^
--table-name Notifications ^
--attribute-definitions AttributeName=garageId,AttributeType=S AttributeName=notificationId,AttributeType=S ^
--key-schema AttributeName=garageId,KeyType=HASH AttributeName=notificationId,KeyType=RANGE ^
--billing-mode PAY_PER_REQUEST ^
--endpoint-url http://localhost:8000 ^
--region ap-south-1

aws dynamodb create-table ^
  --table-name PaymentOrders ^
  --attribute-definitions ^
    AttributeName=orderId,AttributeType=S ^
  --key-schema ^
    AttributeName=orderId,KeyType=HASH ^
  --billing-mode PAY_PER_REQUEST ^
  --endpoint-url http://localhost:8000 ^
  --region ap-south-1

aws dynamodb create-table ^
  --table-name WebhookEvents ^
  --attribute-definitions AttributeName=eventId,AttributeType=S ^
  --key-schema AttributeName=eventId,KeyType=HASH ^
  --billing-mode PAY_PER_REQUEST ^
  --endpoint-url http://localhost:8000

aws dynamodb create-table ^
  --table-name AuthRateLimits ^
  --attribute-definitions AttributeName=rateLimitKey,AttributeType=S ^
  --key-schema AttributeName=rateLimitKey,KeyType=HASH ^
  --billing-mode PAY_PER_REQUEST ^
  --endpoint-url http://localhost:8000
