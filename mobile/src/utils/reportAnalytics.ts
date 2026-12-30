export type ReportLineItem = {
  actualPrice?: number | string
  estimatedPrice?: number | string
  actualUnitPrice?: number | string
  estimatedUnitPrice?: number | string
  unitPrice?: number | string
  totalPrice?: number | string
  quantity?: number | string
}

export type ReportJob = {
  jobId?: string | number
  status?: string
  createdAt?: string | number
  completedAt?: string | number
  updatedAt?: string | number
  totalAmount?: number | string
  total?: number | string
  laborCost?: number | string
  discount?: number | string
  workerId?: string | number | null
  workerName?: string
  vehicleNumber?: string
  vehicleBrand?: string
  vehicleModel?: string
  customerName?: string
  services?: (ReportLineItem & { name?: string })[]
  parts?: (ReportLineItem & {
    inventoryId?: string | number | null
    partId?: string | number | null
    name?: string
  })[]
}

const toAmount = (value: number | string | undefined) => {
  const amount = Number(value ?? 0)
  return Number.isFinite(amount) ? amount : 0
}

export const getJobAmount = (job: ReportJob) => {
  const explicitTotal = job.totalAmount ?? job.total
  if (explicitTotal !== undefined) {
    return Math.max(0, toAmount(explicitTotal))
  }

  const serviceTotal = (job.services || []).reduce((total, service) => {
    const unitPrice = toAmount(
      service.actualPrice ?? service.estimatedPrice
    )
    return total + unitPrice * Math.max(1, toAmount(service.quantity) || 1)
  }, 0)

  const partTotal = (job.parts || []).reduce((total, part) => {
    const quantity = Math.max(1, toAmount(part.quantity) || 1)
    const lineTotal = part.totalPrice
    const unitPrice = toAmount(
      part.actualUnitPrice ??
        part.unitPrice ??
        part.estimatedUnitPrice
    )
    return total + (
      lineTotal !== undefined
        ? Math.max(0, toAmount(lineTotal))
        : unitPrice * quantity
    )
  }, 0)

  return Math.max(
    0,
    serviceTotal +
      partTotal +
      toAmount(job.laborCost) -
      toAmount(job.discount)
  )
}

export const normalizeReportStatus = (status?: string) =>
  String(status || "")
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, "_")

export const isCompletedReportJob = (job: ReportJob) => {
  const status = normalizeReportStatus(job.status)
  return status === "completed" || status === "delivered"
}

export const parseReportDate = (value: unknown): Date | undefined => {
  if (
    typeof value !== "string" &&
    typeof value !== "number" &&
    !(value instanceof Date)
  ) {
    return undefined
  }

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : date
}

export const getReportCompletionDate = (job: ReportJob) =>
  parseReportDate(job.completedAt) ||
  parseReportDate(job.updatedAt) ||
  parseReportDate(job.createdAt)

export const isSameLocalDay = (
  value: unknown,
  target: Date
) => {
  const date = parseReportDate(value)
  return Boolean(
    date &&
      date.getFullYear() === target.getFullYear() &&
      date.getMonth() === target.getMonth() &&
      date.getDate() === target.getDate()
  )
}
