import React, { useState, useCallback } from "react"
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from "react-native"
import { MaterialIcons, Ionicons } from "@expo/vector-icons"
import { useNavigation, useFocusEffect } from "@react-navigation/native"

import { getGarageProfile } from "../../services/garageService"
import { getJobs } from "../../services/jobService"
import { getWorkers } from "../../services/workerService"
import { getLowStockItems } from "../../services/inventoryService"
import { useAuth } from "../../context/AuthContext"
import {
  getPlanUsage,
  PlanUsageResponse,
} from "../../services/subscriptionService"
import { useTranslation } from "../../context/LanguageContext"
import { getNotificationUnreadCount } from "../../services/notificationService"
import { localizeStoredValue } from "../../utils/localizeStoredValue"
import {
  getReportCompletionDate,
  isCompletedReportJob,
  isSameLocalDay,
} from "../../utils/reportAnalytics"

interface GarageProfile {
  garageName?: string
  city?: string
  state?: string
  address?: string
}

interface ServiceItem {
  name?: string
  quantity?: number
  actualPrice?: number
  estimatedPrice?: number
}

interface Job {
  jobId: string
  createdAt?: string
  completedAt?: string
  updatedAt?: string
  garageId?: string
  workerId?: string
  status: "completed" | "pending" | "progress" | "in-progress" | "inProgress" | string
  customerName?: string
  customerAddress?: string
  phone?: string
  vehicleNumber?: string
  vehicleModel?: string
  vehicleBrand?: string
  vehicleType?: string
  laborCost?: number
  discount?: number
  services?: ServiceItem[]
  id?: string | number
  totalAmount?: number
  total?: number
  assignedWorkerId?: string | number
  workerName?: string
  deliveryDate?: string
  assignedWorker?: { id?: string | number }
  vehicle?: { number?: string; model?: string }
  customer?: string | { name?: string }
}

interface Worker {
  workerId: string
  name?: string
  role?: string
  active?: boolean
  phone?: string
  id?: string | number
}

interface LowStockItem {
  id: string | number
  name?: string
}

export default function DashboardScreen() {
  const navigation = useNavigation<any>()
  const { user } = useAuth()
  const { t } = useTranslation()

  // Dynamic Role Verification
  const userRole = user?.role?.toLowerCase() || "worker"
  const isOwner = userRole === "owner"
  const isWorker = userRole === "worker"

  // ==================================
  // STATE
  // ==================================
  const [garage, setGarage] = useState<GarageProfile | null>(null)
  const [jobs, setJobs] = useState<Job[]>([])
  const [workers, setWorkers] = useState<Worker[]>([])
  const [lowStockItems, setLowStockItems] = useState<LowStockItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [hasLoadError, setHasLoadError] = useState(false)
  const [planUsage, setPlanUsage] = useState<PlanUsageResponse | null>(null)
  const [planUsageLoading, setPlanUsageLoading] = useState(true)
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0)

  // ==================================
  // HELPER: JOB TOTAL CALCULATOR
  // ==================================
  const getJobTotal = (job: Job): number => {
    if (typeof job.totalAmount === "number") return job.totalAmount
    if (typeof job.total === "number") return job.total

    let servicesTotal = 0
    if (Array.isArray(job.services)) {
      servicesTotal = job.services.reduce(
        (sum, service) =>
          sum + Number(service.actualPrice ?? service.estimatedPrice ?? 0),
        0
      )
    }

    const labor = Number(job.laborCost ?? 0)
    const discount = Number(job.discount ?? 0)

    const calculatedTotal = servicesTotal + labor - discount
    return calculatedTotal > 0 ? calculatedTotal : 0
  }

  const loadNotificationCount = useCallback(async () => {
    if (!isOwner) {
      setUnreadNotificationCount(0)
      return
    }

    try {
      const response = await getNotificationUnreadCount()

      const count = Number(
        response?.unreadCount ??
        response?.count ??
        0
      )

      setUnreadNotificationCount(
        Number.isFinite(count) ? Math.max(count, 0) : 0
      )
    } catch {
      console.error("[Dashboard] Failed to load unread notification count.")
    }
  }, [isOwner])

  // ==================================
  // LOAD ALL DATA
  // ==================================
  const loadAllData = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true)
    if (isOwner) setPlanUsageLoading(true)

    try {
      const calls: Promise<any>[] = [getGarageProfile(), getJobs()]
      if (isOwner) {
        calls.push(getWorkers(), getLowStockItems(), getPlanUsage())
      }

      const results = await Promise.allSettled(calls)
      const requestNames = isOwner
        ? ["garage profile", "jobs", "workers", "inventory", "subscription"]
        : ["garage profile", "jobs"]
      const failedRequests = results.flatMap((result, index) =>
        result.status === "rejected"
          ? [{ section: requestNames[index], error: result.reason }]
          : []
      )

      setHasLoadError(failedRequests.length > 0)
      failedRequests.forEach(({ section }) => {
        console.error(`[Dashboard] Failed to load ${section}.`)
      })

      // 1. Garage Profile
      if (results[0]?.status === "fulfilled") {
        const res = results[0].value
        setGarage(res?.garage || res || null)
      }

      // 2. Jobs
      if (results[1]?.status === "fulfilled") {
        const res = results[1].value
        const jobList: Job[] = Array.isArray(res)
          ? res
          : Array.isArray(res?.jobs)
          ? res.jobs
          : []
        setJobs(jobList)
      }

      // Owner-only admin calls
      if (isOwner) {
        if (results[2]?.status === "fulfilled") {
          const res = results[2].value
          setWorkers(Array.isArray(res) ? res : res?.workers || [])
        }
        if (results[3]?.status === "fulfilled") {
          const res = results[3].value
          setLowStockItems(Array.isArray(res) ? res : res?.items || [])
        }
        if (results[4]?.status === "fulfilled") {
          setPlanUsage(results[4].value)
        }
      }
    } catch (error) {
      setHasLoadError(true)
      console.error("[Dashboard] Failed to load dashboard data", {
        message:
          error instanceof Error
            ? error.message
            : "Unknown error",
      })
    } finally {
      setLoading(false)
      setPlanUsageLoading(false)
    }
  }, [isOwner])

  useFocusEffect(
    useCallback(() => {
      void loadAllData()
      void loadNotificationCount()
    }, [loadAllData, loadNotificationCount])
  )

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await loadAllData(true)
    setRefreshing(false)
  }, [loadAllData])

  // ==================================
  // ROLE-BASED JOB FILTERING
  // ==================================
  const displayedJobs = isOwner
    ? jobs // Owners see all jobs (workers' + own)
    : jobs.filter((job) => {
        const assignedWorkerId =
          job.workerId ?? job.assignedWorkerId ?? job.assignedWorker?.id
        const currentUserId = user?.workerId ?? user?.id
        return String(assignedWorkerId) === String(currentUserId)
      })

  // ==================================
  // STATISTICS & METRICS
  // ==================================
  const totalJobsCount = displayedJobs.length
  const completedJobs = displayedJobs.filter((job) => job.status === "completed").length
  const pendingJobs = displayedJobs.filter((job) => job.status === "pending").length
  const inProgressJobs = displayedJobs.filter((job) =>
    ["progress", "in-progress", "inProgress"].includes(job.status)
  ).length

  const today = new Date()
  const jobsCreatedToday = displayedJobs.filter((job) =>
    isSameLocalDay(job.createdAt, today)
  )
  const completedToday = displayedJobs.filter(
    (job) =>
      isCompletedReportJob(job) &&
      isSameLocalDay(getReportCompletionDate(job), today)
  )
  const completedValueToday = completedToday.reduce(
    (sum, job) => sum + getJobTotal(job),
    0
  )

  // ==================================
  // PLAN USAGE CALCULATIONS (OWNER ONLY)
  // ==================================
  const rawPlanName = planUsage?.planName || planUsage?.planCode
  const normalizedPlanName = String(rawPlanName || "")
    .toLowerCase()
    .trim()
    .replace(/[\s_-]*plan$/, "")
  const planNameKeys: Record<string, string> = {
    free: "staticUI.planCatalog.names.free",
    basic: "staticUI.planCatalog.names.basic",
    growth: "staticUI.planCatalog.names.growth",
    corporate: "staticUI.planCatalog.names.corporate",
  }
  const actualPlanName = planNameKeys[normalizedPlanName]
    ? t(planNameKeys[normalizedPlanName])
    : localizeStoredValue(rawPlanName, Object.values(planNameKeys), t) ||
      rawPlanName ||
      t("dashboard.plan.free")
  const rawJobsUsed = Number(planUsage?.jobsUsed ?? 0)
  const jobsUsed = Number.isFinite(rawJobsUsed) ? Math.max(rawJobsUsed, 0) : 0
  const jobsLimitValue = planUsage?.jobsLimit
  const isUnlimited =
    String(jobsLimitValue ?? "").trim().toLowerCase() === "unlimited" ||
    Number(jobsLimitValue) === -1
  const numericJobLimit = Number(jobsLimitValue ?? 0)
  const boosterJobs = Number(planUsage?.boosterJobs ?? 0)
  const fallbackTotalJobsAvailable =
    Number.isFinite(numericJobLimit) && numericJobLimit >= 0
      ? numericJobLimit + (Number.isFinite(boosterJobs) ? boosterJobs : 0)
      : numericJobLimit
  const reportedTotalJobsAvailable = Number(planUsage?.totalJobsAvailable)
  const totalJobsAvailable = Number.isFinite(reportedTotalJobsAvailable)
    ? reportedTotalJobsAvailable
    : fallbackTotalJobsAvailable

  const backendUsagePercentage = Number(planUsage?.usagePercentage)
  const calculatedUsagePercentage =
    totalJobsAvailable > 0
      ? Math.round((jobsUsed / totalJobsAvailable) * 100)
      : 0

  const usagePercentage = isUnlimited
    ? 0
    : Number.isFinite(backendUsagePercentage)
    ? Math.min(Math.max(Math.round(backendUsagePercentage), 0), 100)
    : Math.min(Math.max(calculatedUsagePercentage, 0), 100)

  const planRingColor = isUnlimited
    ? "#16A34A"
    : usagePercentage >= 100
    ? "#DC2626"
    : usagePercentage >= 80
    ? "#EA580C"
    : "#2563EB"

  const planRingBackground = isUnlimited
    ? "#ECFDF5"
    : usagePercentage >= 100
    ? "#FEF2F2"
    : usagePercentage >= 80
    ? "#FFF7ED"
    : "#EFF6FF"

  const recentJobs = displayedJobs.slice(0, 5)

  const getStatusColor = (status: string) => {
    if (status === "completed") return "#16A34A"
    if (status === "pending") return "#DC2626"
    if (["progress", "in-progress", "inProgress"].includes(status)) return "#EA580C"
    return "#2563EB"
  }

  const getStatusText = (status: string) => {
    if (status === "completed") return t("dashboard.status.completed")
    if (status === "pending") return t("dashboard.status.pending")
    if (["progress", "in-progress", "inProgress"].includes(status))
      return t("dashboard.status.inProgress")
    return status?.toUpperCase() || t("dashboard.status.unknown")
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {hasLoadError && (
          <View
            style={{
              margin: 16,
              padding: 12,
              borderRadius: 10,
              backgroundColor: "#FEF2F2",
            }}
          >
            <Text style={{ color: "#991B1B", marginBottom: 8 }}>
              {t("common.somethingWentWrong")}
            </Text>
            <TouchableOpacity onPress={() => void loadAllData()}>
              <Text style={{ color: "#2563EB", fontWeight: "700" }}>
                {t("common.retry")}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* HEADER CONTAINER */}
        <View style={styles.headerCard}>
          <View style={styles.headerInfo}>
            <Text style={styles.greeting}>
              {t("dashboard.welcome") }
            </Text>
            <Text style={styles.header} numberOfLines={1}>
              {loading
                ? t("dashboard.loading")
                : garage?.garageName || t("dashboard.defaultGarage") }
            </Text>
            <Text style={styles.subHeader} numberOfLines={1}>
              {garage?.city
                ? `${garage.city}${garage.state ? `, ${garage.state}` : ""}`
                : garage?.address || t("dashboard.defaultSubtitle") }
            </Text>
            <View style={styles.roleBadge}>
              <Text style={styles.roleText}>
                {user?.role?.toUpperCase() || t("jobs.worker").toUpperCase()}
              </Text>
            </View>
          </View>

          {isOwner && (
          <View style={styles.headerActions}>
            {/* Notifications */}
            <TouchableOpacity
              style={styles.notificationButton}
              onPress={() => navigation.navigate("Notifications")}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t("notifications.title")}
            >
              <Ionicons
                name="notifications-outline"
                size={25}
                color="#1D4ED8"
              />

              {unreadNotificationCount > 0 && (
                <View style={styles.notificationBadge}>
                  <Text style={styles.notificationBadgeText}>
                    {unreadNotificationCount > 99
                      ? "99+"
                      : unreadNotificationCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            {/* Plan */}
            <TouchableOpacity
              style={styles.planHeaderContainer}
              onPress={() => navigation.navigate("PlanUsage")}
              activeOpacity={0.7}
            >
              <View
                style={[
                  styles.planRing,
                  {
                    borderColor: planRingColor,
                    backgroundColor: planRingBackground,
                  },
                ]}
              >
                {planUsageLoading ? (
                  <ActivityIndicator
                    size="small"
                    color={planRingColor}
                  />
                ) : isUnlimited ? (
                  <Text
                    style={[
                      styles.planRingNumber,
                      { color: planRingColor },
                    ]}
                  >
                    ∞
                  </Text>
                ) : (
                  <Text
                    style={[
                      styles.planRingNumber,
                      { color: planRingColor },
                    ]}
                  >
                    {usagePercentage}%
                  </Text>
                )}
              </View>

              <Text
                style={[
                  styles.planNameHeader,
                  { color: planRingColor },
                ]}
                numberOfLines={1}
              >
                {actualPlanName}
              </Text>
              {planUsage && !planUsageLoading && (
                <Text style={styles.planUsageCount} numberOfLines={1}>
                  {jobsUsed} / {isUnlimited ? "∞" : totalJobsAvailable}{" "}
                  {t("reports.jobsShort")}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}
        </View>

        {/* WORKER DASHBOARD METRICS */}
        {isWorker ? (
          <View style={styles.statsContainer}>
            <View style={styles.card}>
              <View style={styles.iconBox}>
                <MaterialIcons name="assignment-ind" size={22} color="#2563EB" />
              </View>
              <Text style={styles.cardValue}>{totalJobsCount}</Text>
              <Text style={styles.cardTitle}>{t("dashboard.stats.myJobs") }</Text>
            </View>

            <View style={styles.card}>
              <View style={[styles.iconBox, styles.bgOrange]}>
                <MaterialIcons name="build-circle" size={22} color="#EA580C" />
              </View>
              <Text style={styles.cardValue}>{inProgressJobs}</Text>
              <Text style={styles.cardTitle}>{t("dashboard.stats.inProgress") }</Text>
            </View>

            <View style={styles.card}>
              <View style={[styles.iconBox, styles.bgGreen]}>
                <MaterialIcons name="check-circle" size={22} color="#16A34A" />
              </View>
              <Text style={styles.cardValue}>{completedJobs}</Text>
              <Text style={styles.cardTitle}>{t("dashboard.stats.completed") }</Text>
            </View>

            <View style={styles.card}>
              <View style={[styles.iconBox, styles.bgRed]}>
                <MaterialIcons name="pending-actions" size={22} color="#DC2626" />
              </View>
              <Text style={styles.cardValue}>{pendingJobs}</Text>
              <Text style={styles.cardTitle}>{t("dashboard.stats.pending") }</Text>
            </View>
          </View>
        ) : (
          /* OWNER DASHBOARD METRICS */
          <>
          <Text style={styles.sectionTitle}>{t("reports.dailySummary")}</Text>
          <View style={styles.statsContainer}>
            <View style={styles.card}>
              <View style={styles.iconBox}>
                <MaterialIcons name="build" size={22} color="#2563EB" />
              </View>
              <Text style={styles.cardValue}>{jobsCreatedToday.length}</Text>
              <Text style={styles.cardTitle}>
                {t("reports.jobsCreatedToday")}
              </Text>
            </View>

            <View style={styles.card}>
              <View style={[styles.iconBox, styles.bgRed]}>
                <MaterialIcons name="pending-actions" size={22} color="#DC2626" />
              </View>
              <Text style={styles.cardValue}>{pendingJobs}</Text>
              <Text style={styles.cardTitle}>
                {t("dashboard.stats.pendingJobs") }
              </Text>
            </View>

            <View style={styles.card}>
              <View style={[styles.iconBox, styles.bgGreen]}>
                <MaterialIcons name="check-circle" size={22} color="#16A34A" />
              </View>
              <Text style={styles.cardValue}>{completedToday.length}</Text>
              <Text style={styles.cardTitle}>
                {t("reports.jobsCompletedToday")}
              </Text>
            </View>

            <View style={styles.card}>
              <View style={[styles.iconBox, styles.bgBlue]}>
                <MaterialIcons name="payments" size={22} color="#2563EB" />
              </View>
              <Text style={styles.cardValue} numberOfLines={1} adjustsFontSizeToFit>
                ₹{completedValueToday.toLocaleString("en-IN")}
              </Text>
              <Text style={styles.cardTitle}>
                {t("reports.completedValueToday")}
              </Text>
            </View>
          </View>
          </>
        )}

        {/* QUICK ACTIONS */}
        <Text style={styles.sectionTitle}>
          {t("dashboard.sections.quickActions") }
        </Text>
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={[styles.actionBtn, !isOwner && styles.actionBtnFull]}
            onPress={() => navigation.navigate("CreateJob")}
            activeOpacity={0.7}
          >
            <MaterialIcons name="add-circle" size={30} color="#2563EB" />
            <Text style={styles.actionText}>
              {t("dashboard.actions.createJob") }
            </Text>
          </TouchableOpacity>

          {isOwner && (
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => navigation.navigate("Reports")}
              activeOpacity={0.7}
            >
              <MaterialIcons
                name="assessment"
                size={26}
                color="#2563EB"
              />
              <Text style={styles.actionText}>
                {t("dashboard.actions.reports") }
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* BUSINESS OVERVIEW (OWNER ONLY) */}
        {isOwner && (
          <>
            <Text style={styles.sectionTitle}>
              {t("dashboard.sections.businessOverview") }
            </Text>
            <View style={styles.overviewCard}>
              <View style={styles.overviewRow}>
                <View style={styles.overviewIcon}>
                  <Ionicons name="people-outline" size={20} color="#2563EB" />
                </View>
                <View style={styles.overviewText}>
                  <Text style={styles.overviewTitle}>
                    {t("dashboard.overview.workers") }
                  </Text>
                  <Text style={styles.overviewSubtitle}>
                    {t("dashboard.overview.workersSubtitle") }
                  </Text>
                </View>
                <Text style={styles.overviewValue}>{workers.length}</Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.overviewRow}>
                <View style={styles.overviewIcon}>
                  <MaterialIcons name="build-circle" size={20} color="#EA580C" />
                </View>
                <View style={styles.overviewText}>
                  <Text style={styles.overviewTitle}>
                    {t("dashboard.overview.inProgress") }
                  </Text>
                  <Text style={styles.overviewSubtitle}>
                    {t("dashboard.overview.inProgressSubtitle") }
                  </Text>
                </View>
                <Text style={styles.overviewValue}>{inProgressJobs}</Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.overviewRow}>
                <View style={[styles.overviewIcon, styles.bgRed]}>
                  <Ionicons name="warning-outline" size={20} color="#DC2626" />
                </View>
                <View style={styles.overviewText}>
                  <Text style={styles.overviewTitle}>
                    {t("dashboard.overview.lowStock") }
                  </Text>
                  <Text style={styles.overviewSubtitle}>
                    {t("dashboard.overview.lowStockSubtitle") }
                  </Text>
                </View>
                <Text
                  style={[
                    styles.overviewValue,
                    { color: lowStockItems.length > 0 ? "#DC2626" : "#16A34A" },
                  ]}
                >
                  {lowStockItems.length}
                </Text>
              </View>
            </View>
          </>
        )}

        {/* RECENT / ASSIGNED JOBS LIST */}
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>
            {isWorker ? t("dashboard.sections.myAssignedJobs")  : t("dashboard.sections.recentJobs") }
          </Text>
          <TouchableOpacity onPress={() => navigation.navigate("Jobs")}>
            <Text style={styles.viewAll}>
              {t("dashboard.actions.viewAll") }
            </Text>
          </TouchableOpacity>
        </View>

        {recentJobs.length === 0 ? (
          <View style={styles.emptyCard}>
            <MaterialIcons name="assignment" size={36} color="#9CA3AF" />
            <Text style={styles.emptyTitle}>
              {isWorker ? t("dashboard.empty.noAssignedJobsTitle")  : t("dashboard.empty.noJobsTitle") }
            </Text>
            <Text style={styles.emptyText}>
              {isWorker
                ? t("dashboard.empty.noAssignedJobsSubtitle")
                : t("dashboard.empty.noJobsSubtitle") }
            </Text>
            <TouchableOpacity
              style={styles.emptyButton}
              onPress={() => navigation.navigate("CreateJob")}
            >
              <Text style={styles.emptyButtonText}>
                {t("dashboard.actions.createJob") }
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          recentJobs.map((item) => {
            const total = getJobTotal(item)
            const keyId = item.jobId || item.id

            const customerName =
              typeof item.customer === "string"
                ? item.customer
                : item.customerName || item.customer?.name || t("jobs.customer")

            const vehicleNumber =
              item.vehicleNumber || item.vehicle?.number || t("jobs.vehicle")
            const localizedVehicleType = localizeStoredValue(
              item.vehicleType,
              [
                "jobs.twoWheeler",
                "jobs.fourWheeler",
                "garageProfile.vehicles.twoWheeler",
                "garageProfile.vehicles.threeWheeler",
                "garageProfile.vehicles.carSuv",
              ],
              t
            )

            return (
              <TouchableOpacity
                key={keyId}
                style={styles.jobCard}
                onPress={() =>
                  navigation.navigate("JobDetail", {
                    jobId: keyId,
                    job: item,
                    editAllowed: true,
                  })
                }
                activeOpacity={0.7}
              >
                {/* ROW 1: Vehicle number + amount */}
                <View style={styles.jobTopRow}>
                  <View style={styles.vehicleDetails}>
                    <Ionicons
                      name={
                        localizedVehicleType.includes("2") ||
                        localizedVehicleType.toLowerCase().includes("two") ||
                        localizedVehicleType === t("jobs.twoWheeler") ||
                        localizedVehicleType === t("garageProfile.vehicles.twoWheeler")
                          ? "bicycle"
                          : "car-sport"
                      }
                      size={15}
                      color="#2563EB"
                    />

                    <Text style={styles.vehicle} numberOfLines={1}>
                      {vehicleNumber}
                    </Text>
                  </View>

                  {isOwner && (
                    <Text style={styles.amount} numberOfLines={1}>
                      ₹{Number(total).toLocaleString("en-IN")}
                    </Text>
                  )}
                </View>

                {/* ROW 2: Customer + status */}
                <View style={styles.jobBottomRow}>
                  <Text style={styles.customer} numberOfLines={1}>
                    {customerName}
                  </Text>

                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: getStatusColor(item.status) },
                    ]}
                  >
                    <Text style={styles.statusText} numberOfLines={1}>
                      {getStatusText(item.status)}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            )
          })
        )}

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F9FAFB" },
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 16 },

  headerCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#EFF6FF",
    padding: 16,
    borderRadius: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#DBEAFE",
  },
  headerInfo: { flex: 1, marginRight: 12 },
  greeting: { fontSize: 13, color: "#3B82F6", fontWeight: "600" },
  header: { fontSize: 20, fontWeight: "700", color: "#1E3A8A", marginTop: 2 },
  subHeader: { fontSize: 13, color: "#4B5563", marginTop: 2 },
  roleBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#DBEAFE",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 6,
  },
  roleText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#1D4ED8",
  },
  planHeaderContainer: { alignItems: "center" },
  planRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 3,
    justifyContent: "center",
    alignItems: "center",
  },
  planRingNumber: { fontSize: 12, fontWeight: "700" },
  planNameHeader: { fontSize: 11, fontWeight: "600", marginTop: 4 },
  planUsageCount: { fontSize: 9, color: "#6B7280", marginTop: 1 },

  statsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  card: {
    width: "48%",
    backgroundColor: "#FFFFFF",
    padding: 14,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  bgRed: { backgroundColor: "#FEF2F2" },
  bgGreen: { backgroundColor: "#ECFDF5" },
  bgBlue: { backgroundColor: "#EFF6FF" },
  bgOrange: { backgroundColor: "#FFF7ED" },
  cardValue: { fontSize: 18, fontWeight: "700", color: "#111827" },
  cardTitle: { fontSize: 12, color: "#6B7280", marginTop: 2 },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 12,
  },
  quickActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginHorizontal: 4,
  },
  actionBtnFull: {
    marginHorizontal: 0,
  },
  actionText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    marginLeft: 8,
  },
  overviewCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 20,
  },
  overviewRow: { flexDirection: "row", alignItems: "center" },
  overviewIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  overviewText: { flex: 1 },
  overviewTitle: { fontSize: 14, fontWeight: "600", color: "#111827" },
  overviewSubtitle: { fontSize: 12, color: "#6B7280", marginTop: 2 },
  overviewValue: { fontSize: 16, fontWeight: "700", color: "#111827" },
  divider: { height: 1, backgroundColor: "#F3F4F6", marginVertical: 12 },
  sectionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  viewAll: { fontSize: 13, fontWeight: "600", color: "#2563EB" },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    padding: 24,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#374151",
    marginTop: 8,
  },
  emptyText: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 4,
    textAlign: "center",
  },
  emptyButton: {
    marginTop: 14,
    backgroundColor: "#2563EB",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  emptyButtonText: { color: "#FFFFFF", fontSize: 13, fontWeight: "600" },
  jobCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  jobTopRow: {
    height: 23,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  vehicleDetails: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  vehicle: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    color: "#111827",
  },
  customer: {
    flex: 1,
    minWidth: 0,
    fontSize: 11,
    color: "#4B5563",
  },
  amount: {
    fontSize: 13,
    fontWeight: "700",
    color: "#111827",
    marginLeft: 8,
  },

  jobBottomRow: {
    height: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
    gap: 8,
  },
  statusBadge: {
    maxWidth: 100,
    flexShrink: 0,
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderRadius: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  statusText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  bottomSpacer: { height: 100 },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  notificationButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DBEAFE",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },

  notificationBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#DC2626",
    borderWidth: 2,
    borderColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 3,
  },

  notificationBadgeText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "800",
    lineHeight: 12,
  },
})