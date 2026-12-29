const assert = require("node:assert/strict")
const test = require("node:test")

process.env.WORKERS_TABLE_NAME = "Workers"

const { db } = require("../dist/config/dynamodb")
const {
  getWorkerById,
  resetWorkerPin,
  updateWorker,
  updateWorkerStatus,
} = require("../dist/services/worker.service")

const workerItem = {
  workerId: { S: "worker-1" },
  garageId: { S: "garage-1" },
  name: { S: "Mechanic" },
  role: { S: "Mechanic" },
  phone: { S: "9876543210" },
  pinHash: { S: "secret-hash" },
}

test("worker access and mutations stay within the authenticated garage", async () => {
  const originalSend = db.send
  const commands = []

  db.send = async (command) => {
    commands.push(command)
    if (command.constructor.name === "GetItemCommand") {
      return { Item: workerItem }
    }
    return {}
  }

  try {
    assert.equal(
      await getWorkerById("worker-1", "garage-2"),
      null
    )

    const worker = await getWorkerById("worker-1", "garage-1")
    assert.equal(worker.pinHash, undefined)

    await updateWorker("garage-1", "worker-1", {
      name: "Mechanic",
      role: "Mechanic",
      phone: "9876543210",
    })
    await updateWorkerStatus("garage-1", "worker-1", false)
    await resetWorkerPin("garage-1", "worker-1", "1234")

    const updates = commands.filter(
      (command) => command.constructor.name === "UpdateItemCommand"
    )
    assert.equal(updates.length, 3)
    for (const command of updates) {
      assert.equal(command.input.ConditionExpression, "garageId = :garageId")
      assert.deepEqual(command.input.ExpressionAttributeValues[":garageId"], {
        S: "garage-1",
      })
    }
  } finally {
    db.send = originalSend
  }
})
