import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Platform
} from "react-native"

import {
  printJobSheet,
  shareJobSheet
} from "../../services/jobSheetService"

import { getWorkers } from "../../services/workerService"
import { useCallback, useState } from "react"
import { useFocusEffect } from "@react-navigation/native"
import { Picker } from "@react-native-picker/picker"
import { Ionicons, Feather } from "@expo/vector-icons"
import { useTranslation } from "../../context/LanguageContext"
import { localizeStoredValue } from "../../utils/localizeStoredValue"

import {
  getJobById,
  deleteJob,
  updateJobStatus
} from "../../services/jobService"

export default function JobDetailScreen({ route, navigation }: any) {
  const { t } = useTranslation()
  const { jobId } = route.params

  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [job, setJob] = useState<any>(null)
  const [workers, setWorkers] = useState<any[]>([])

  const loadJob = async () => {
    setLoading(true)
    setLoadFailed(false)

    try {
      const [jobResponse, workersResponse] = await Promise.all([
        getJobById(jobId),
        getWorkers()
      ])

      setWorkers(workersResponse.workers || [])
      setJob(jobResponse.job)
    } catch (err) {
      console.error("[JobDetail] Failed to load job.")
      setLoadFailed(true)
    } finally {
      setLoading(false)
    }
  }

  const assignedWorker = workers.find(
    (worker: any) => String(worker.workerId) === String(job?.workerId)
  )

  useFocusEffect(
    useCallback(() => {
      loadJob()
    }, [jobId])
  )

  const updateStatus = async (status: string) => {
    try {
      await updateJobStatus(jobId, status)
      setJob({
        ...job,
        status
      })
    } catch {
      Alert.alert(t("jobs.errorTitle"), t("jobs.unableToUpdateStatus"))
    }
  }

  const deleteCurrentJob = async () => {
    // WEB
    if (Platform.OS === "web") {
      const confirmed = window.confirm(t("jobs.deleteJobConfirm"))

      if (!confirmed) return

      try {
        setLoading(true)
        await deleteJob(jobId)
        navigation.goBack()
      } catch {
        console.error("[JobDetail] Failed to delete job.")
        setLoading(false)
        window.alert(t("jobs.unableToDeleteJob"))
      }

      return
    }

    // ANDROID / IOS
    Alert.alert(
      t("jobs.deleteJobTitle"),
      t("jobs.deleteJobConfirm"),
      [
        {
          text: t("jobs.cancel"),
          style: "cancel"
        },
        {
          text: t("jobs.delete"),
          style: "destructive",
          onPress: async () => {
            try {
              setLoading(true)
              await deleteJob(jobId)
              navigation.goBack()
            } catch {
              console.error("[JobDetail] Failed to delete job.")
              setLoading(false)
              Alert.alert(t("jobs.errorTitle"), t("jobs.unableToDeleteJob"))
            }
          }
        }
      ]
    )
  }

  const handlePrintJobSheet = async () => {
    try {
      await printJobSheet(job, assignedWorker, t)
    } catch {
      console.error("[JobDetail] Failed to print job sheet.")

      if (Platform.OS === "web") {
        window.alert(t("jobs.unableToPrintJobSheet") )
      } else {
        Alert.alert(
          t("jobs.errorTitle"),
          t("jobs.unableToPrintJobSheet")
        )
      }
    }
  }

  const handleShareJobSheet = async () => {
    try {
      await shareJobSheet(job, assignedWorker, t)
    } catch {
      console.error("[JobDetail] Failed to share job sheet.")

      if (Platform.OS === "web") {
        window.alert(
          t("jobs.shareNotAvailableWeb")
        )
      } else {
        Alert.alert(
          t("jobs.errorTitle"),
          t("jobs.unableToShareJobSheet")
        )
      }
    }
  }

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    )
  }

  if (!job) {
    return (
      <View style={styles.loader}>
        <Text style={{ marginBottom: 12 }}>
          {loadFailed
            ? t("jobs.unableToLoadJob")
            : t("common.somethingWentWrong")}
        </Text>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={loadJob}
        >
          <Text style={styles.buttonText}>
            {t("common.retry")}
          </Text>
        </TouchableOpacity>
      </View>
    )
  }

  /* Services Calculations */
  const servicesEstimatedSubtotal = (job.services || []).reduce(
    (sum: number, item: any) => {
      const quantity = Number(item.quantity ?? 1)
      const estimatedPrice = Number(item.estimatedPrice || 0)
      return sum + estimatedPrice * quantity
    },
    0
  )

  const servicesActualSubtotal = (job.services || []).reduce(
    (sum: number, item: any) => {
      const quantity = Number(item.quantity ?? 1)
      const estimatedPrice = Number(item.estimatedPrice || 0)
      const actualPrice =
        item.actualPrice !== null &&
        item.actualPrice !== undefined &&
        item.actualPrice !== ""
          ? Number(item.actualPrice)
          : estimatedPrice

      return sum + actualPrice * quantity
    },
    0
  )

  /* Parts Calculations */
  const partsEstimatedSubtotal = (job.parts || []).reduce(
    (sum: number, item: any) => {
      const quantity = Number(item.quantity || 1)
      const estimatedUnitPrice = Number(item.estimatedUnitPrice || item.price || item.unitPrice || 0)
      return sum + estimatedUnitPrice * quantity
    },
    0
  )

  const partsActualSubtotal = (job.parts || []).reduce(
    (sum: number, item: any) => {
      if (item.totalPrice !== undefined && item.totalPrice !== null) {
        return sum + Number(item.totalPrice)
      }
      const quantity = Number(item.quantity || 1)
      const actualUnitPrice = Number(
        item.actualUnitPrice !== undefined && item.actualUnitPrice !== null
          ? item.actualUnitPrice
          : item.estimatedUnitPrice || 0
      )
      return sum + actualUnitPrice * quantity
    },
    0
  )

  /* Labor & Discount Calculations */
  const laborCost = Number(job.laborCost || 0)
  const discountPercent = Number(job.discount || 0)

  // Estimated Grand Total
  const rawEstimatedTotal = servicesEstimatedSubtotal + partsEstimatedSubtotal + laborCost
  const estimatedDiscountAmount = (rawEstimatedTotal * Math.min(discountPercent, 100)) / 100
  const estimatedGrandTotal = Math.max(0, rawEstimatedTotal - estimatedDiscountAmount)

  // Actual Grand Total
  const rawActualTotal = servicesActualSubtotal + partsActualSubtotal + laborCost
  const actualDiscountAmount = (rawActualTotal * Math.min(discountPercent, 100)) / 100
  const calculatedActualTotal = Math.max(0, rawActualTotal - actualDiscountAmount)

  const actualGrandTotal = job.totalAmount !== undefined && job.totalAmount !== null && Number(job.totalAmount) > 0
    ? Number(job.totalAmount)
    : calculatedActualTotal

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* TOP HEADER WITH BACK BUTTON */}
      <View style={styles.topHeaderBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Feather name="arrow-left" size={24} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.screenTitle}>{t("jobs.jobDetails") }</Text>
      </View>

      {/* HEADER CARD */}
      <View style={styles.headerCard}>
        <View>
          <Text style={styles.vehicleNumber}>{job.vehicleNumber}</Text>
          <Text style={styles.vehicleModel}>
            {job.vehicleBrand} {job.vehicleModel}
          </Text>
        </View>

        <View style={styles.statusContainer}>
          <Picker
            testID="job-status-picker"
            selectedValue={job.status}
            style={styles.statusPicker}
            onValueChange={updateStatus}
          >
            <Picker.Item label={t("jobs.pending")} value="pending" />
            <Picker.Item label={t("jobs.inProgress")} value="progress" />
            <Picker.Item label={t("jobs.waitingParts")} value="waiting_parts" />
            <Picker.Item label={t("jobs.ready")} value="ready" />
            <Picker.Item label={t("jobs.completed")} value="completed" />
            <Picker.Item label={t("jobs.delivered")} value="delivered" />
          </Picker>
        </View>
      </View>

      {/* CUSTOMER */}
      <View style={styles.card}>
        <Text style={styles.cardSectionTitle}>{t("jobs.customer")}</Text>

        <View style={styles.infoRow}>
          <Ionicons name="person-outline" size={18} color="#2563EB" />
          <Text style={styles.infoText}>{job.customerName}</Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="call-outline" size={18} color="#2563EB" />
          <Text style={styles.infoText}>{job.phone}</Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="location-outline" size={18} color="#2563EB" />
          <Text style={styles.infoText}>{job.customerAddress || "-"}</Text>
        </View>
      </View>

      {/* VEHICLE */}
      <View style={styles.card}>
        <Text style={styles.cardSectionTitle}>{t("jobs.vehicle")}</Text>

        <View style={styles.detailRow}>
          <Text style={styles.label}>{t("jobs.brand")}</Text>
          <Text style={styles.value}>{job.vehicleBrand || "-"}</Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.label}>{t("jobs.model")}</Text>
          <Text style={styles.value}>{job.vehicleModel}</Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.label}>{t("jobs.type")}</Text>
          <Text style={styles.value}>
            {localizeStoredValue(
              job.vehicleType,
              [
                "jobs.twoWheeler",
                "jobs.fourWheeler",
                "garageProfile.vehicles.twoWheeler",
                "garageProfile.vehicles.threeWheeler",
                "garageProfile.vehicles.carSuv",
              ],
              t
            )}
          </Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.label}>{t("jobs.odometer")}</Text>
          <Text style={styles.value}>
            {job.odometer ? `${job.odometer} ${t("jobs.km")}` : "-"}
          </Text>
        </View>
      </View>

      {/* JOB INFO */}
      <View style={styles.card}>
        <Text style={styles.cardSectionTitle}>{t("jobs.jobInformation")}</Text>

        <View style={styles.detailRow}>
          <Text style={styles.label}>{t("jobs.assignedWorker")}</Text>
          <Text style={styles.value}>{job.workerName || assignedWorker?.name || "-"}</Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.label}>{t("jobs.priority")}</Text>
          <Text style={styles.value}>
            {localizeStoredValue(
              job.priority,
              ["jobs.priorityLow", "jobs.priorityNormal", "jobs.priorityHigh"],
              t
            ) || "-"}
          </Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.label}>{t("jobs.delivery")}</Text>
          <Text style={styles.value}>
            {job.deliveryDate
              ? new Date(job.deliveryDate).toLocaleString()
              : "-"}
          </Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.label}>{t("jobs.complaint")}</Text>
          <Text style={styles.value}>{job.complaint || "-"}</Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.label}>{t("jobs.inspection")}</Text>
          <Text style={styles.value}>{job.inspectionNotes || "-"}</Text>
        </View>
      </View>

      {/* SERVICES */}
      <View style={styles.card}>
        <Text style={styles.cardSectionTitle}>{t("jobs.services")}</Text>

        {(job.services || []).length === 0 ? (
          <Text style={{ color: "#9CA3AF" }}>
            {t("jobs.noServicesAdded")}
          </Text>
        ) : (
          (job.services || []).map((service: any, index: number) => {
            const quantity = Number(service.quantity ?? 1)
            const estimatedPrice = Number(service.estimatedPrice || 0)
            const actualPrice =
              service.actualPrice !== null &&
              service.actualPrice !== undefined &&
              service.actualPrice !== ""
                ? Number(service.actualPrice)
                : estimatedPrice

            return (
              <View key={index} style={styles.serviceCard}>
                <View style={styles.serviceHeader}>
                  <Text style={styles.serviceName}>{service.name}</Text>
                  <Text style={styles.serviceQty}>
                    {t("jobs.qty")}: {quantity}
                  </Text>
                </View>

                <View style={styles.priceRow}>
                  <Text style={styles.priceLabel}>{t("jobs.estimatedPrice")}</Text>
                  <Text style={styles.estimatedPrice}>₹{estimatedPrice * quantity}</Text>
                </View>

                <View style={styles.priceRow}>
                  <Text style={styles.priceLabel}>{t("jobs.actualPrice")}</Text>
                  <Text style={styles.actualPrice}>₹{actualPrice * quantity}</Text>
                </View>
              </View>
            )
          })
        )}
      </View>

      {/* PARTS */}
      <View style={styles.card}>
        <Text style={styles.cardSectionTitle}>{t("jobs.sparePartsAndInventory") }</Text>

        {(job.parts || []).length === 0 ? (
          <Text style={{ color: "#9CA3AF" }}>
            {t("jobs.noPartsAdded")}
          </Text>
        ) : (
          (job.parts || []).map((part: any, index: number) => {
            const quantity = Number(part.quantity || 1)
            const estimatedUnitPrice = Number(part.estimatedUnitPrice || part.price || part.unitPrice || 0)
            const actualUnitPrice = Number(
              part.actualUnitPrice !== undefined && part.actualUnitPrice !== null
                ? part.actualUnitPrice
                : estimatedUnitPrice
            )
            const itemTotal = part.totalPrice ? Number(part.totalPrice) : quantity * actualUnitPrice

            return (
              <View key={index} style={styles.serviceCard}>
                <View style={styles.serviceHeader}>
                  <Text style={styles.serviceName}>{part.name}</Text>
                  <Text style={styles.serviceQty}>
                    {t("jobs.qty")}: {quantity}
                  </Text>
                </View>

                <View style={styles.priceRow}>
                  <Text style={styles.priceLabel}>{t("jobs.estimatedPrice")}</Text>
                  <Text style={styles.estimatedPrice}>₹{estimatedUnitPrice * quantity}</Text>
                </View>

                <View style={styles.priceRow}>
                  <Text style={styles.priceLabel}>{t("jobs.actualPrice")}</Text>
                  <Text style={styles.actualPrice}>₹{itemTotal}</Text>
                </View>
              </View>
            )
          })
        )}
      </View>

      {/* BILLING SUMMARY CARD */}
      <View style={styles.totalCard}>
        <Text style={styles.summarySectionTitle}>{t("jobs.billingSummary")}</Text>

        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>{t("jobs.servicesSubtotal")}</Text>
          <Text style={styles.summaryValue}>₹{servicesActualSubtotal}</Text>
        </View>

        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>{t("jobs.partsSubtotal") }</Text>
          <Text style={styles.summaryValue}>₹{partsActualSubtotal}</Text>
        </View>

        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>{t("jobs.laborFee")}</Text>
          <Text style={styles.summaryValue}>+ ₹{laborCost}</Text>
        </View>

        {discountPercent > 0 && (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>
              {t("jobs.discountLabel")} ({discountPercent}%):
            </Text>
            <Text style={[styles.summaryValue, { color: "#059669" }]}>
              - ₹{actualDiscountAmount.toFixed(2)}
            </Text>
          </View>
        )}

        <View style={styles.actualTotalDivider} />

        <View style={styles.summaryRow}>
          <Text style={styles.totalLabel}>{t("jobs.estimatedBill")}</Text>
          <Text style={styles.estimatedTotalAmount}>₹{estimatedGrandTotal.toFixed(2)}</Text>
        </View>

        <View style={styles.actualTotalRow}>
          <Text style={styles.actualTotalLabel}>{t("jobs.currentActualTotal")}</Text>
          <Text style={styles.actualTotalAmount}>₹{actualGrandTotal.toFixed(2)}</Text>
        </View>
      </View>

      {/* ACTION BUTTONS */}

      <TouchableOpacity
        testID="job-edit-button"
        style={styles.primaryButton}
        onPress={() =>
          navigation.navigate("EditJobScreen", { job })
        }
      >
        <Ionicons
          name="create-outline"
          size={20}
          color="white"
        />

        <Text style={styles.buttonText}>
          {t("jobs.editJob")}
        </Text>
      </TouchableOpacity>


      {/* JOB SHEET */}

      <View style={styles.jobSheetActions}>

        <TouchableOpacity
          testID="job-print-button"
          style={styles.jobSheetButton}
          onPress={handlePrintJobSheet}
        >
          <Ionicons
            name="print-outline"
            size={20}
            color="#2563EB"
          />

          <Text style={styles.jobSheetButtonText}>
            {t("jobs.printJobSheet") }
          </Text>
        </TouchableOpacity>


        <TouchableOpacity
          testID="job-share-button"
          style={styles.jobSheetButton}
          onPress={handleShareJobSheet}
        >
          <Ionicons
            name="share-social-outline"
            size={20}
            color="#2563EB"
          />

          <Text style={styles.jobSheetButtonText}>
            {t("jobs.shareJobSheet") }
          </Text>
        </TouchableOpacity>

      </View>


      {/* INVOICE */}

      <TouchableOpacity
        testID="job-invoice-button"
        style={[
          styles.invoiceButton,
          job.status !== "completed" &&
            styles.disabledButton
        ]}
        disabled={job.status !== "completed"}
        onPress={() =>
          navigation.navigate("Invoice", { jobId })
        }
      >
        <Ionicons
          name="document-text-outline"
          size={20}
          color="white"
        />

        <Text style={styles.buttonText}>
          {job.status === "completed"
            ? t("jobs.generateInvoice")
            : t("jobs.completeJobFirst")}
        </Text>
      </TouchableOpacity>


      {job.status !== "completed" && (
        <Text style={styles.invoiceHint}>
          {t("jobs.invoiceHint")}
        </Text>
      )}


      <TouchableOpacity
        style={styles.deleteButton}
        onPress={deleteCurrentJob}
      >
        <Ionicons
          name="trash-outline"
          size={20}
          color="white"
        />

        <Text style={styles.buttonText}>
          {t("jobs.deleteJob")}
        </Text>
      </TouchableOpacity>

      <View style={{ height: 40 }} />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    padding: 16
  },
  topHeaderBar: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    marginTop: 8
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB"
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#111827"
  },
  disabledButton: {
    backgroundColor: "#9CA3AF",
    opacity: 0.7
  },
  invoiceHint: {
    textAlign: "center",
    color: "#6B7280",
    fontSize: 13,
    marginTop: 8,
    marginBottom: 14,
    fontStyle: "italic"
  },
  loader: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center"
  },
  headerCard: {
    backgroundColor: "#2563EB",
    borderRadius: 22,
    padding: 20,
    marginBottom: 18
  },
  vehicleNumber: {
    color: "white",
    fontSize: 26,
    fontWeight: "700"
  },
  vehicleModel: {
    color: "#DBEAFE",
    marginTop: 6,
    fontSize: 15
  },
  statusContainer: {
    marginTop: 18,
    backgroundColor: "white",
    borderRadius: 12,
    overflow: "hidden"
  },
  statusPicker: {
    height: 50
  },
  card: {
    backgroundColor: "white",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 18,
    marginBottom: 16,
  },
  cardSectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 14
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12
  },
  infoText: {
    marginLeft: 10,
    color: "#374151",
    fontSize: 15,
    flex: 1
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14
  },
  label: {
    color: "#6B7280",
    fontSize: 14
  },
  value: {
    color: "#111827",
    fontWeight: "600",
    flex: 1,
    textAlign: "right",
    marginLeft: 20
  },
  totalLabel: {
    color: "#D1D5DB"
  },
  primaryButton: {
    backgroundColor: "#2563EB",
    height: 55,
    borderRadius: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14
  },
  invoiceButton: {
    backgroundColor: "#16A34A",
    height: 55,
    borderRadius: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14
  },
  deleteButton: {
    backgroundColor: "#DC2626",
    height: 55,
    borderRadius: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center"
  },
  buttonText: {
    color: "white",
    fontWeight: "700",
    fontSize: 16,
    marginLeft: 8
  },
  serviceCard: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    marginBottom: 4
  },
  serviceHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    gap: 8,
  },
  serviceName: {
    fontWeight: "600",
    color: "#111827",
    flex: 1,
    flexShrink: 1,
  },

  serviceQty: {
    color: "#6B7280",
    flexShrink: 0,
    fontSize: 13,
  },
  priceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
    gap: 12,
  },
  priceLabel: {
    color: "#6B7280",
    fontSize: 13,
    flex: 1,
    flexShrink: 1,
  },
  estimatedPrice: {
    color: "#2563EB",
    fontWeight: "600",
    fontSize: 14,
    flexShrink: 0,
    textAlign: "right",
  },

  actualPrice: {
    color: "#16A34A",
    fontWeight: "700",
    fontSize: 14,
    flexShrink: 0,
    textAlign: "right",
  },
  totalCard: {
    backgroundColor: "#1E293B",
    borderRadius: 16,
    padding: 20,
    marginVertical: 12,
    borderWidth: 1,
    borderColor: "#334155",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 4
  },
  summarySectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#F8FAFC",
    marginBottom: 16,
    letterSpacing: 0.3
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 6
  },
  summaryLabel: {
    fontSize: 14,
    color: "#94A3B8",
    fontWeight: "500"
  },
  summaryValue: {
    fontSize: 15,
    color: "#F1F5F9",
    fontWeight: "600"
  },
  actualTotalDivider: {
    height: 1,
    backgroundColor: "#334155",
    marginVertical: 14
  },
  estimatedTotalAmount: {
    fontSize: 15,
    color: "#64748B",
    fontWeight: "500",
    textDecorationLine: "line-through"
  },
  actualTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    paddingTop: 12,
    backgroundColor: "rgba(16, 185, 129, 0.08)",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingBottom: 12
  },
  actualTotalLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: "#F8FAFC"
  },
  actualTotalAmount: {
    fontSize: 22,
    fontWeight: "800",
    color: "#10B981"
  },
  jobSheetActions: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14
  },

  jobSheetButton: {
    flex: 1,
    height: 55,
    borderRadius: 16,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center"
  },

  jobSheetButtonText: {
    color: "#2563EB",
    fontWeight: "700",
    fontSize: 14,
    marginLeft: 7
  },
})