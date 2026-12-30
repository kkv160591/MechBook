import { useCallback, useMemo, useState } from "react"
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native"
import { Feather, MaterialIcons } from "@expo/vector-icons"
import { useFocusEffect, useNavigation } from "@react-navigation/native"

import { useAuth } from "../../context/AuthContext"
import { useTranslation } from "../../context/LanguageContext"
import { getInventory } from "../../services/inventoryService"
import { getJobs } from "../../services/jobService"
import {
  getPlanUsage,
  PlanUsageResponse,
} from "../../services/subscriptionService"
import { getWorkers } from "../../services/workerService"
import {
  getJobAmount,
  getReportCompletionDate,
  isCompletedReportJob,
  isSameLocalDay,
  normalizeReportStatus,
  parseReportDate,
  ReportJob,
} from "../../utils/reportAnalytics"

type RevenuePeriod = "day" | "week" | "month"
type ActivityDays = 7 | 30 | 90
type FailedReportSource = "workers" | "inventory" | "plan"

type ReportWorker = {
  workerId?: string | number
  id?: string | number
  name?: string
}

type ReportInventoryItem = {
  partId?: string | number
  inventoryId?: string | number
  id?: string | number
  name?: string
}

type RevenueBucket = {
  key: string
  label: string
  start: Date
  end: Date
  value: number
}

const responseList = <T,>(response: unknown, keys: string[]): T[] => {
  if (Array.isArray(response)) return response as T[]

  if (response && typeof response === "object") {
    const record = response as Record<string, unknown>
    for (const key of keys) {
      if (Array.isArray(record[key])) return record[key] as T[]
    }
  }

  throw new Error(`Expected an array in the ${keys.join("/")} response`)
}

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate())

const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)

const startOfWeek = (date: Date) => {
  const start = startOfDay(date)
  const daysSinceMonday = (start.getDay() + 6) % 7
  start.setDate(start.getDate() - daysSinceMonday)
  return start
}

const dateKey = (date: Date) =>
  `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`

const buildRevenueBuckets = (
  period: RevenuePeriod,
  now: Date,
  locale: string,
  jobs: ReportJob[]
): RevenueBucket[] => {
  let starts: Date[]
  let getLabel: (date: Date) => string

  if (period === "day") {
    const today = startOfDay(now)
    starts = Array.from({ length: 7 }, (_, index) =>
      addDays(today, index - 6)
    )
    getLabel = (date) =>
      date.toLocaleDateString(locale, { weekday: "short" })
  } else if (period === "week") {
    const currentWeek = startOfWeek(now)
    starts = Array.from({ length: 8 }, (_, index) =>
      addDays(currentWeek, (index - 7) * 7)
    )
    getLabel = (date) =>
      date.toLocaleDateString(locale, { day: "numeric", month: "short" })
  } else {
    starts = Array.from({ length: 6 }, (_, index) =>
      new Date(now.getFullYear(), now.getMonth() + index - 5, 1)
    )
    getLabel = (date) =>
      date.toLocaleDateString(locale, { month: "short" })
  }

  const completedJobs = jobs.filter(isCompletedReportJob)

  return starts.map((start, index) => {
    const end =
      period === "day"
        ? addDays(start, 1)
        : period === "week"
          ? addDays(start, 7)
          : new Date(start.getFullYear(), start.getMonth() + 1, 1)
    const value = completedJobs.reduce((total, job) => {
      const completedAt = getReportCompletionDate(job)
      return completedAt && completedAt >= start && completedAt < end
        ? total + getJobAmount(job)
        : total
    }, 0)

    return {
      key: `${dateKey(start)}-${index}`,
      label: getLabel(start),
      start,
      end,
      value,
    }
  })
}

const formatCurrency = (amount: number) =>
  `₹${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`

const formatCompactCurrency = (amount: number) => {
  if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(1)}Cr`
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`
  if (amount >= 1000) return `₹${(amount / 1000).toFixed(1)}k`
  return `₹${Math.round(amount)}`
}

const getReportTotal = (jobs: ReportJob[]) =>
  jobs.reduce((total, job) => total + getJobAmount(job), 0)

export default function ReportsScreen() {
  const navigation = useNavigation<any>()
  const { user } = useAuth()
  const { language, t } = useTranslation()
  const isOwner = user?.role?.toLowerCase() === "owner"

  const [jobs, setJobs] = useState<ReportJob[]>([])
  const [workers, setWorkers] = useState<ReportWorker[]>([])
  const [inventory, setInventory] = useState<ReportInventoryItem[]>([])
  const [planUsage, setPlanUsage] = useState<PlanUsageResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const [failedSources, setFailedSources] = useState<FailedReportSource[]>([])
  const [revenuePeriod, setRevenuePeriod] = useState<RevenuePeriod>("day")
  const [activityDays, setActivityDays] = useState<ActivityDays>(30)
  const [vehicleSearch, setVehicleSearch] = useState("")

  const loadReports = useCallback(async () => {
    if (!isOwner) {
      setLoading(false)
      return
    }

    setLoading(true)
    setLoadFailed(false)
    setFailedSources([])

    try {
      const [
        jobsResult,
        workersResult,
        inventoryResult,
        usageResult,
      ] = await Promise.allSettled([
        getJobs(),
        getWorkers(),
        getInventory(),
        getPlanUsage(),
      ])

      if (jobsResult.status === "rejected") {
        console.error("[Reports] Failed to load jobs.")
        setLoadFailed(true)
        return
      }

      try {
        setJobs(responseList<ReportJob>(jobsResult.value, ["jobs"]))
      } catch {
        console.error("[Reports] Jobs response was invalid.")
        setLoadFailed(true)
        return
      }

      const failed: FailedReportSource[] = []
      if (workersResult.status === "fulfilled") {
        try {
          setWorkers(
            responseList<ReportWorker>(workersResult.value, ["workers"])
          )
        } catch {
          console.error("[Reports] Workers response was invalid.")
          failed.push("workers")
        }
      } else {
        console.error("[Reports] Failed to load workers.")
        failed.push("workers")
      }

      if (inventoryResult.status === "fulfilled") {
        try {
          setInventory(
            responseList<ReportInventoryItem>(inventoryResult.value, [
              "parts",
              "inventory",
              "items",
            ])
          )
        } catch {
          console.error("[Reports] Inventory response was invalid.")
          failed.push("inventory")
        }
      } else {
        console.error("[Reports] Failed to load inventory.")
        failed.push("inventory")
      }

      if (usageResult.status === "fulfilled") {
        setPlanUsage(usageResult.value)
      } else {
        console.error("[Reports] Failed to load plan usage.")
        failed.push("plan")
      }

      setFailedSources(failed)
    } catch (error) {
      console.error(
        "[Reports] Unexpected error while loading report data.",
        error instanceof Error ? error.message : "Unknown error"
      )
      setLoadFailed(true)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [isOwner])

  useFocusEffect(
    useCallback(() => {
      void loadReports()
    }, [loadReports])
  )

  const now = new Date()
  const todayJobs = jobs.filter((job) =>
    isSameLocalDay(job.createdAt, now)
  )
  const completedToday = jobs.filter(
    (job) =>
      isCompletedReportJob(job) &&
      isSameLocalDay(getReportCompletionDate(job), now)
  )
  const pendingJobs = jobs.filter(
    (job) => normalizeReportStatus(job.status) === "pending"
  )

  const revenueBuckets = buildRevenueBuckets(
    revenuePeriod,
    now,
    language,
    jobs
  )
  const revenueTotal = revenueBuckets.reduce(
    (total, bucket) => total + bucket.value,
    0
  )
  const maxRevenue = Math.max(
    1,
    ...revenueBuckets.map((bucket) => bucket.value)
  )

  const activityStart = startOfDay(now)
  activityStart.setDate(activityStart.getDate() - activityDays + 1)

  const workerPerformance = useMemo(() => {
    const counts = new Map<string, number>()
    const names = new Map<string, string>()

    for (const worker of workers) {
      const id = worker.workerId ?? worker.id
      if (id !== undefined) {
        const key = String(id)
        names.set(key, worker.name || t("staticUI.common.unknown"))
        counts.set(key, 0)
      }
    }

    for (const job of jobs) {
      const completedAt = getReportCompletionDate(job)
      if (
        !isCompletedReportJob(job) ||
        !completedAt ||
        completedAt < activityStart ||
        completedAt > now
      ) {
        continue
      }

      const workerId = job.workerId
      if (workerId === undefined || workerId === null || workerId === "") {
        continue
      }

      const key = String(workerId)
      counts.set(key, (counts.get(key) || 0) + 1)
      if (!names.has(key) && job.workerName) names.set(key, job.workerName)
    }

    return [...counts.entries()]
      .map(([id, count]) => ({
        id,
        name: names.get(id) || t("staticUI.common.unknown"),
        count,
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  }, [activityStart.getTime(), jobs, now.getTime(), t, workers])
  const maxWorkerJobs = Math.max(
    1,
    ...workerPerformance.map((worker) => worker.count)
  )

  const inventoryUsage = useMemo(() => {
    const names = new Map<string, string>()
    for (const item of inventory) {
      const id = item.partId ?? item.inventoryId ?? item.id
      if (id !== undefined && item.name) names.set(String(id), item.name)
    }

    const usage = new Map<string, { name: string; quantity: number }>()
    for (const job of jobs) {
      const createdAt = parseReportDate(job.createdAt)
      if (!createdAt || createdAt < activityStart || createdAt > now) continue

      for (const part of job.parts || []) {
        const partId = part.inventoryId ?? part.partId
        if (partId === undefined || partId === null || partId === "") continue

        const key = String(partId)
        const quantity = Math.max(1, Number(part.quantity) || 1)
        const current = usage.get(key)
        usage.set(key, {
          name:
            part.name ||
            names.get(key) ||
            t("staticUI.common.unknown"),
          quantity: (current?.quantity || 0) + quantity,
        })
      }
    }

    return [...usage.entries()]
      .map(([id, item]) => ({ id, ...item }))
      .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name))
      .slice(0, 5)
  }, [activityStart.getTime(), inventory, jobs, now.getTime(), t])
  const maxPartUsage = Math.max(
    1,
    ...inventoryUsage.map((item) => item.quantity)
  )

  const normalizedVehicleSearch = vehicleSearch
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
  const vehicleHistory = useMemo(() => {
    if (!normalizedVehicleSearch) return []

    return jobs
      .filter((job) =>
        String(job.vehicleNumber || "")
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "")
          .includes(normalizedVehicleSearch)
      )
      .sort((a, b) => {
        const dateA = parseReportDate(a.createdAt)?.getTime() || 0
        const dateB = parseReportDate(b.createdAt)?.getTime() || 0
        return dateB - dateA
      })
  }, [jobs, normalizedVehicleSearch])

  const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1)
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const createdThisMonth = jobs.filter((job) => {
    const date = parseReportDate(job.createdAt)
    return Boolean(date && date >= thisMonthStart && date < nextMonthStart)
  })
  const createdLastMonth = jobs.filter((job) => {
    const date = parseReportDate(job.createdAt)
    return Boolean(date && date >= lastMonthStart && date < thisMonthStart)
  })
  const completedThisMonth = jobs.filter((job) => {
    const date = getReportCompletionDate(job)
    return Boolean(
      isCompletedReportJob(job) &&
        date &&
        date >= thisMonthStart &&
        date < nextMonthStart
    )
  })
  const completedLastMonth = jobs.filter((job) => {
    const date = getReportCompletionDate(job)
    return Boolean(
      isCompletedReportJob(job) &&
        date &&
        date >= lastMonthStart &&
        date < thisMonthStart
    )
  })

  const jobLimit = planUsage?.jobsLimit
  const unlimitedJobs =
    String(jobLimit ?? "").toLowerCase() === "unlimited" ||
    Number(jobLimit) === -1
  const numericJobLimit = Number(jobLimit)
  const boosterJobs = Number(planUsage?.boosterJobs || 0)
  const fallbackTotalJobsAvailable =
    Number.isFinite(numericJobLimit) && numericJobLimit >= 0
      ? numericJobLimit + (Number.isFinite(boosterJobs) ? boosterJobs : 0)
      : 0
  const reportedTotalJobsAvailable = Number(planUsage?.totalJobsAvailable)
  const totalJobsAvailable = Number.isFinite(reportedTotalJobsAvailable)
    ? reportedTotalJobsAvailable
    : fallbackTotalJobsAvailable
  const jobsUsed = Number(planUsage?.jobsUsed)
  const hasJobUsage = Number.isFinite(jobsUsed)
  const jobsUsagePercentage =
    unlimitedJobs || totalJobsAvailable === 0 || !hasJobUsage
      ? 0
      : Math.min(Math.max((jobsUsed / totalJobsAvailable) * 100, 0), 100)

  const formatDate = (value: unknown) => {
    const date = parseReportDate(value)
    return date
      ? date.toLocaleDateString(language, {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : t("staticUI.common.notAvailable")
  }

  const getStatusLabel = (status?: string) => {
    const normalized = normalizeReportStatus(status)
    if (normalized === "completed" || normalized === "delivered") {
      return t("jobs.completed")
    }
    if (normalized === "pending") return t("jobs.pending")
    if (normalized === "progress" || normalized === "in_progress") {
      return t("jobs.inProgress")
    }
    return status || t("dashboard.status.unknown")
  }

  const renderPeriodOptions = <T extends string | number>(
    options: { value: T; label: string }[],
    value: T,
    onChange: (nextValue: T) => void
  ) => (
    <View style={styles.periodOptions}>
      {options.map((option) => (
        <TouchableOpacity
          key={option.value}
          style={[
            styles.periodOption,
            value === option.value && styles.periodOptionActive,
          ]}
          activeOpacity={0.75}
          onPress={() => onChange(option.value)}
        >
          <Text
            style={[
              styles.periodOptionText,
              value === option.value && styles.periodOptionTextActive,
            ]}
          >
            {option.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  )

  const renderComparisonBars = (
    title: string,
    currentValue: number,
    previousValue: number,
    formatValue: (value: number) => string
  ) => {
    const maxValue = Math.max(1, currentValue, previousValue)
    const rows = [
      { label: t("reports.thisMonth"), value: currentValue, color: "#2563EB" },
      { label: t("reports.lastMonth"), value: previousValue, color: "#93C5FD" },
    ]

    return (
      <View style={styles.comparisonMetric}>
        <Text style={styles.comparisonMetricTitle}>{title}</Text>
        {rows.map((row) => (
          <View key={row.label} style={styles.comparisonRow}>
            <Text style={styles.comparisonLabel}>{row.label}</Text>
            <View style={styles.comparisonTrack}>
              <View
                style={[
                  styles.comparisonFill,
                  {
                    width: `${Math.max((row.value / maxValue) * 100, row.value > 0 ? 4 : 0)}%`,
                    backgroundColor: row.color,
                  },
                ]}
              />
            </View>
            <Text style={styles.comparisonValue}>{formatValue(row.value)}</Text>
          </View>
        ))}
      </View>
    )
  }

  const onRefresh = async () => {
    setRefreshing(true)
    await loadReports()
  }

  if (!isOwner) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorTitle}>{t("reports.ownerOnly")}</Text>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.primaryButtonText}>{t("common.back")}</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            activeOpacity={0.7}
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel={t("common.back")}
          >
            <Feather name="arrow-left" size={22} color="#111827" />
          </TouchableOpacity>
          <View style={styles.headerText}>
            <Text style={styles.title}>{t("reports.title")}</Text>
            <Text style={styles.subtitle}>{t("reports.subtitle")}</Text>
          </View>
          <TouchableOpacity
            style={styles.refreshButton}
            activeOpacity={0.7}
            onPress={() => void loadReports()}
            accessibilityRole="button"
            accessibilityLabel={t("common.retry")}
          >
            <Feather name="refresh-cw" size={19} color="#2563EB" />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.centeredLoading}>
            <ActivityIndicator size="large" color="#2563EB" />
          </View>
        ) : loadFailed ? (
          <View style={styles.errorCard}>
            <MaterialIcons
              name="error-outline"
              size={32}
              color="#DC2626"
            />
            <Text style={styles.errorTitle}>{t("reports.loadFailed")}</Text>
            <TouchableOpacity
              style={styles.primaryButton}
              activeOpacity={0.8}
              onPress={() => void loadReports()}
            >
              <Text style={styles.primaryButtonText}>{t("common.retry")}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {failedSources.length > 0 && (
              <View style={styles.partialError}>
                <Text style={styles.partialErrorText}>
                  {t("reports.partialLoadFailed")}
                </Text>
                <TouchableOpacity onPress={() => void loadReports()}>
                  <Text style={styles.partialRetry}>
                    {t("common.retry")}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t("reports.dailySummary")}</Text>
              <View style={styles.statsGrid}>
                <View style={styles.statCard}>
                  <View style={styles.statIconBlue}>
                    <MaterialIcons name="add-task" size={20} color="#2563EB" />
                  </View>
                  <Text style={styles.statValue}>{todayJobs.length}</Text>
                  <Text style={styles.statLabel}>
                    {t("reports.jobsCreatedToday")}
                  </Text>
                </View>
                <View style={styles.statCard}>
                  <View style={styles.statIconRed}>
                    <MaterialIcons
                      name="pending-actions"
                      size={20}
                      color="#DC2626"
                    />
                  </View>
                  <Text style={styles.statValue}>{pendingJobs.length}</Text>
                  <Text style={styles.statLabel}>
                    {t("reports.pendingJobs")}
                  </Text>
                </View>
                <View style={styles.statCard}>
                  <View style={styles.statIconGreen}>
                    <MaterialIcons
                      name="check-circle-outline"
                      size={20}
                      color="#16A34A"
                    />
                  </View>
                  <Text style={styles.statValue}>{completedToday.length}</Text>
                  <Text style={styles.statLabel}>
                    {t("reports.jobsCompletedToday")}
                  </Text>
                </View>
                <View style={styles.statCard}>
                  <View style={styles.statIconPurple}>
                    <MaterialIcons
                      name="payments"
                      size={20}
                      color="#7C3AED"
                    />
                  </View>
                  <Text
                    style={styles.statValue}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {formatCurrency(getReportTotal(completedToday))}
                  </Text>
                  <Text style={styles.statLabel}>
                    {t("reports.completedValueToday")}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.headingIconBlue}>
                  <MaterialIcons name="show-chart" size={21} color="#2563EB" />
                </View>
                <Text style={styles.cardTitle}>{t("reports.revenueTitle")}</Text>
              </View>
              {renderPeriodOptions(
                [
                  { value: "day", label: t("reports.periodDays") },
                  { value: "week", label: t("reports.periodWeeks") },
                  { value: "month", label: t("reports.periodMonths") },
                ],
                revenuePeriod,
                setRevenuePeriod
              )}
              <View style={styles.revenueTotalRow}>
                <Text style={styles.revenueTotalLabel}>
                  {t("reports.completedValue")}
                </Text>
                <Text style={styles.revenueTotal}>
                  {formatCurrency(revenueTotal)}
                </Text>
              </View>
              <View style={styles.chart}>
                {revenueBuckets.map((bucket) => (
                  <View key={bucket.key} style={styles.chartColumn}>
                    <Text style={styles.chartValue} numberOfLines={1}>
                      {formatCompactCurrency(bucket.value)}
                    </Text>
                    <View style={styles.chartTrack}>
                      <View
                        style={[
                          styles.chartBar,
                          {
                            height: `${
                              bucket.value > 0
                                ? Math.max((bucket.value / maxRevenue) * 100, 6)
                                : 2
                            }%`,
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.chartLabel} numberOfLines={1}>
                      {bucket.label}
                    </Text>
                  </View>
                ))}
              </View>
              <Text style={styles.disclaimer}>
                {t("reports.revenueDisclaimer")}
              </Text>
            </View>

            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.headingIconOrange}>
                  <MaterialIcons name="groups" size={21} color="#EA580C" />
                </View>
                <Text style={styles.cardTitle}>
                  {t("reports.workerPerformance")}
                </Text>
              </View>
              {renderPeriodOptions(
                [
                  { value: 7, label: t("reports.days7") },
                  { value: 30, label: t("reports.days30") },
                  { value: 90, label: t("reports.days90") },
                ],
                activityDays,
                setActivityDays
              )}
              {failedSources.includes("workers") ? (
                <Text style={styles.emptyText}>
                  {t("reports.sectionUnavailable")}
                </Text>
              ) : workerPerformance.length === 0 ? (
                <Text style={styles.emptyText}>
                  {t("reports.noWorkerData")}
                </Text>
              ) : (
                workerPerformance.map((worker) => (
                  <View key={worker.id} style={styles.rankedRow}>
                    <Text style={styles.rankedName} numberOfLines={1}>
                      {worker.name}
                    </Text>
                    <View style={styles.rankedTrack}>
                      <View
                        style={[
                          styles.rankedFill,
                          {
                            width: `${
                              worker.count > 0
                                ? Math.max(
                                    (worker.count / maxWorkerJobs) * 100,
                                    4
                                  )
                                : 0
                            }%`,
                            backgroundColor: "#F97316",
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.rankedCount}>
                      {t("reports.completedCount").replace(
                        "{count}",
                        String(worker.count)
                      )}
                    </Text>
                  </View>
                ))
              )}
            </View>

            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.headingIconGreen}>
                  <MaterialIcons
                    name="inventory-2"
                    size={21}
                    color="#16A34A"
                  />
                </View>
                <Text style={styles.cardTitle}>
                  {t("reports.inventoryUsage")}
                </Text>
              </View>
              <Text style={styles.cardDescription}>
                {t("reports.activityDays").replace(
                  "{days}",
                  String(activityDays)
                )}
              </Text>
              {failedSources.includes("inventory") ? (
                <Text style={styles.emptyText}>
                  {t("reports.sectionUnavailable")}
                </Text>
              ) : inventoryUsage.length === 0 ? (
                <Text style={styles.emptyText}>
                  {t("reports.noInventoryUsage")}
                </Text>
              ) : (
                inventoryUsage.map((part) => (
                  <View key={part.id} style={styles.rankedRow}>
                    <Text style={styles.rankedName} numberOfLines={1}>
                      {part.name}
                    </Text>
                    <View style={styles.rankedTrack}>
                      <View
                        style={[
                          styles.rankedFill,
                          {
                            width: `${Math.max(
                              (part.quantity / maxPartUsage) * 100,
                              4
                            )}%`,
                            backgroundColor: "#16A34A",
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.rankedCount}>
                      {t("reports.quantityUsed").replace(
                        "{count}",
                        String(part.quantity)
                      )}
                    </Text>
                  </View>
                ))
              )}
            </View>

            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.headingIconBlue}>
                  <MaterialIcons
                    name="manage-search"
                    size={21}
                    color="#2563EB"
                  />
                </View>
                <Text style={styles.cardTitle}>
                  {t("reports.vehicleHistory")}
                </Text>
              </View>
              <TextInput
                style={styles.searchInput}
                value={vehicleSearch}
                onChangeText={setVehicleSearch}
                placeholder={t("reports.vehicleSearchPlaceholder")}
                placeholderTextColor="#9CA3AF"
                autoCapitalize="characters"
                autoCorrect={false}
              />
              {!normalizedVehicleSearch ? (
                <Text style={styles.emptyText}>
                  {t("reports.vehicleSearchHint")}
                </Text>
              ) : vehicleHistory.length === 0 ? (
                <Text style={styles.emptyText}>
                  {t("reports.noVehicleHistory")}
                </Text>
              ) : (
                vehicleHistory.map((job) => {
                  const serviceNames = (job.services || [])
                    .map((service) => service.name)
                    .filter(Boolean)
                    .join(", ")

                  return (
                    <TouchableOpacity
                      key={String(job.jobId)}
                      style={styles.historyItem}
                      activeOpacity={0.75}
                      onPress={() =>
                        navigation.navigate("JobDetail", {
                          jobId: String(job.jobId),
                        })
                      }
                    >
                      <View style={styles.historyTopRow}>
                        <View style={styles.historyText}>
                          <Text style={styles.historyVehicle}>
                            {job.vehicleNumber || t("jobs.vehicle")}
                          </Text>
                          <Text style={styles.historyCustomer}>
                            {job.customerName || t("jobs.customer")}
                            {job.vehicleModel ? ` • ${job.vehicleModel}` : ""}
                          </Text>
                        </View>
                        <Feather
                          name="chevron-right"
                          size={19}
                          color="#9CA3AF"
                        />
                      </View>
                      <View style={styles.historyBottomRow}>
                        <Text style={styles.historyMeta}>
                          {formatDate(job.createdAt)}
                        </Text>
                        <Text style={styles.historyMeta}>
                          {getStatusLabel(job.status)}
                        </Text>
                        <Text style={styles.historyAmount}>
                          {formatCurrency(getJobAmount(job))}
                        </Text>
                      </View>
                      {serviceNames ? (
                        <Text style={styles.historyServices} numberOfLines={2}>
                          {serviceNames}
                        </Text>
                      ) : null}
                    </TouchableOpacity>
                  )
                })
              )}
            </View>

            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.headingIconPurple}>
                  <MaterialIcons
                    name="data-usage"
                    size={21}
                    color="#7C3AED"
                  />
                </View>
                <Text style={styles.cardTitle}>
                  {t("reports.jobCounter")}
                </Text>
              </View>
              <Text style={styles.cardDescription}>
                {t("reports.planUsage")}
              </Text>
              {failedSources.includes("plan") || !hasJobUsage ? (
                <Text style={styles.emptyText}>
                  {t("reports.usageUnavailable")}
                </Text>
              ) : unlimitedJobs ? (
                <View style={styles.usageValueRow}>
                  <Text style={styles.usageValue}>{jobsUsed}</Text>
                  <Text style={styles.usageUnlimited}>
                    {t("reports.unlimitedJobs")}
                  </Text>
                </View>
              ) : totalJobsAvailable > 0 ? (
                <>
                  <View style={styles.usageValueRow}>
                    <Text style={styles.usageValue}>
                      {jobsUsed} / {totalJobsAvailable}
                    </Text>
                    <Text style={styles.usagePercent}>
                      {Math.round(jobsUsagePercentage)}%
                    </Text>
                  </View>
                  <View style={styles.usageTrack}>
                    <View
                      style={[
                        styles.usageFill,
                        {
                          width: `${jobsUsagePercentage}%`,
                          backgroundColor:
                            jobsUsagePercentage >= 90 ? "#DC2626" : "#2563EB",
                        },
                      ]}
                    />
                  </View>
                </>
              ) : (
                <Text style={styles.emptyText}>
                  {t("reports.usageUnavailable")}
                </Text>
              )}
            </View>

            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.headingIconBlue}>
                  <MaterialIcons
                    name="compare-arrows"
                    size={21}
                    color="#2563EB"
                  />
                </View>
                <Text style={styles.cardTitle}>
                  {t("reports.monthlyComparison")}
                </Text>
              </View>
              {renderComparisonBars(
                t("reports.jobsCreated"),
                createdThisMonth.length,
                createdLastMonth.length,
                String
              )}
              {renderComparisonBars(
                t("reports.completedValue"),
                getReportTotal(completedThisMonth),
                getReportTotal(completedLastMonth),
                formatCompactCurrency
              )}
              <Text style={styles.disclaimer}>
                {t("reports.revenueDisclaimer")}
              </Text>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 36,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    gap: 11,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: {
    flex: 1,
  },
  title: {
    color: "#111827",
    fontSize: 25,
    fontWeight: "700",
  },
  subtitle: {
    color: "#6B7280",
    fontSize: 13,
    marginTop: 3,
  },
  refreshButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  section: {
    marginBottom: 18,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 10,
    marginLeft: 2,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
  },
  statCard: {
    width: "48%",
    minHeight: 124,
    padding: 13,
    borderRadius: 15,
    backgroundColor: "#FFFFFF",
  },
  statIconBlue: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EFF6FF",
    marginBottom: 9,
  },
  statIconRed: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FEF2F2",
    marginBottom: 9,
  },
  statIconGreen: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ECFDF5",
    marginBottom: 9,
  },
  statIconPurple: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F5F3FF",
    marginBottom: 9,
  },
  statValue: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
  },
  statLabel: {
    color: "#6B7280",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  sectionCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 17,
    padding: 16,
    marginBottom: 14,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 13,
    gap: 10,
  },
  headingIconBlue: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EFF6FF",
  },
  headingIconOrange: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF7ED",
  },
  headingIconGreen: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ECFDF5",
  },
  headingIconPurple: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F5F3FF",
  },
  cardTitle: {
    flex: 1,
    color: "#111827",
    fontSize: 17,
    fontWeight: "700",
  },
  cardDescription: {
    color: "#6B7280",
    fontSize: 13,
    lineHeight: 19,
    marginTop: -5,
    marginBottom: 10,
  },
  periodOptions: {
    flexDirection: "row",
    padding: 3,
    backgroundColor: "#F3F4F6",
    borderRadius: 11,
    marginBottom: 14,
  },
  periodOption: {
    flex: 1,
    minHeight: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    paddingHorizontal: 5,
  },
  periodOptionActive: {
    backgroundColor: "#FFFFFF",
    shadowColor: "#111827",
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 1,
  },
  periodOptionText: {
    color: "#6B7280",
    fontSize: 12,
    fontWeight: "600",
  },
  periodOptionTextActive: {
    color: "#1D4ED8",
  },
  revenueTotalRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  revenueTotalLabel: {
    color: "#6B7280",
    fontSize: 13,
  },
  revenueTotal: {
    color: "#111827",
    fontSize: 19,
    fontWeight: "700",
  },
  chart: {
    height: 134,
    flexDirection: "row",
    alignItems: "stretch",
    justifyContent: "space-between",
    gap: 4,
    marginTop: 4,
  },
  chartColumn: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  chartValue: {
    width: "100%",
    color: "#6B7280",
    fontSize: 9,
    textAlign: "center",
    marginBottom: 4,
  },
  chartTrack: {
    height: 88,
    width: "70%",
    justifyContent: "flex-end",
    overflow: "hidden",
    borderRadius: 7,
    backgroundColor: "#EFF6FF",
  },
  chartBar: {
    width: "100%",
    borderRadius: 7,
    backgroundColor: "#3B82F6",
  },
  chartLabel: {
    width: "100%",
    color: "#6B7280",
    fontSize: 9,
    textAlign: "center",
    marginTop: 5,
  },
  disclaimer: {
    color: "#6B7280",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 12,
  },
  emptyText: {
    color: "#6B7280",
    fontSize: 13,
    lineHeight: 19,
    paddingVertical: 6,
  },
  rankedRow: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  rankedName: {
    width: "32%",
    color: "#374151",
    fontSize: 13,
    fontWeight: "600",
  },
  rankedTrack: {
    height: 9,
    flex: 1,
    overflow: "hidden",
    borderRadius: 6,
    backgroundColor: "#F3F4F6",
  },
  rankedFill: {
    height: "100%",
    borderRadius: 6,
  },
  rankedCount: {
    width: 64,
    color: "#6B7280",
    fontSize: 11,
    textAlign: "right",
  },
  searchInput: {
    height: 48,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 11,
    paddingHorizontal: 12,
    color: "#111827",
    fontSize: 15,
    marginBottom: 10,
  },
  historyItem: {
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    paddingVertical: 12,
  },
  historyTopRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  historyText: {
    flex: 1,
  },
  historyVehicle: {
    color: "#111827",
    fontSize: 15,
    fontWeight: "700",
  },
  historyCustomer: {
    color: "#6B7280",
    fontSize: 12,
    marginTop: 3,
  },
  historyBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
    gap: 5,
  },
  historyMeta: {
    color: "#6B7280",
    fontSize: 11,
  },
  historyAmount: {
    color: "#111827",
    fontSize: 12,
    fontWeight: "700",
  },
  historyServices: {
    color: "#4B5563",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 6,
  },
  usageValueRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
    marginBottom: 9,
  },
  usageValue: {
    color: "#111827",
    fontSize: 20,
    fontWeight: "700",
  },
  usagePercent: {
    color: "#2563EB",
    fontSize: 14,
    fontWeight: "700",
  },
  usageUnlimited: {
    color: "#16A34A",
    fontSize: 14,
    fontWeight: "700",
  },
  usageTrack: {
    height: 10,
    backgroundColor: "#E5E7EB",
    borderRadius: 7,
    overflow: "hidden",
  },
  usageFill: {
    height: "100%",
    borderRadius: 7,
  },
  comparisonMetric: {
    marginBottom: 16,
  },
  comparisonMetricTitle: {
    color: "#374151",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 8,
  },
  comparisonRow: {
    minHeight: 32,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  comparisonLabel: {
    width: 65,
    color: "#6B7280",
    fontSize: 11,
  },
  comparisonTrack: {
    height: 10,
    flex: 1,
    borderRadius: 6,
    overflow: "hidden",
    backgroundColor: "#EFF6FF",
  },
  comparisonFill: {
    height: "100%",
    borderRadius: 6,
  },
  comparisonValue: {
    width: 62,
    color: "#374151",
    fontSize: 11,
    fontWeight: "600",
    textAlign: "right",
  },
  centered: {
    flex: 1,
    padding: 24,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
  },
  centeredLoading: {
    minHeight: 240,
    justifyContent: "center",
    alignItems: "center",
  },
  errorCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 17,
    alignItems: "center",
    padding: 24,
    marginTop: 32,
  },
  partialError: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    backgroundColor: "#FFF7ED",
    borderColor: "#FED7AA",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    marginBottom: 14,
  },
  partialErrorText: {
    flex: 1,
    color: "#9A3412",
    fontSize: 12,
    lineHeight: 17,
  },
  partialRetry: {
    color: "#1D4ED8",
    fontSize: 12,
    fontWeight: "700",
  },
  errorTitle: {
    color: "#111827",
    fontSize: 17,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 10,
    marginBottom: 14,
  },
  primaryButton: {
    minHeight: 44,
    minWidth: 120,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#2563EB",
    paddingHorizontal: 18,
    borderRadius: 11,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
})
