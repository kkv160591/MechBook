import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Modal,
  TextInput,
  ActivityIndicator
} from "react-native"
import { MaterialIcons, Ionicons, Feather } from "@expo/vector-icons"
import { useEffect, useState } from "react"
import {
  getWorkerById,
  resetWorkerPin,
  updateWorkerStatus
} from "../../services/workerService"
import { useTranslation } from "../../context/LanguageContext"
import { localizeWorkerRole } from "../../utils/workerRoles"

export default function WorkerDetailsScreen({ route, navigation }: any) {
  const { t } = useTranslation()
  const [worker, setWorker] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  // PIN Modal State
  const [pinModalVisible, setPinModalVisible] = useState(false)
  const [newPin, setNewPin] = useState("")
  const [confirmNewPin, setConfirmNewPin] = useState("")
  const [pinError, setPinError] = useState("")

  useEffect(() => {
    loadWorker()
  }, [])

  const loadWorker = async () => {
    setLoading(true)

    try {
      const response = await getWorkerById(route.params.workerId)
      setWorker(response.worker)
    } catch {
      console.error("[WorkerDetails] Failed to load worker.")
    } finally {
      setLoading(false)
    }
  }

  const handleResetPin = async () => {
    setPinError("")
    if (!newPin || newPin.length !== 4) {
      setPinError(t("workers.validation.pinReq") )
      return
    }
    if (newPin !== confirmNewPin) {
      setPinError(t("workers.validation.pinMatch") )
      return
    }

    try {
      await resetWorkerPin(worker.workerId, newPin)
      setPinModalVisible(false)
      setNewPin("")
      setConfirmNewPin("")
      Alert.alert(
        t("common.successTitle") ,
        t("workers.pinUpdated")
      )
    } catch (error: any) {
      setPinError(
        error?.response?.data?.message || t("common.somethingWentWrong")
      )
    }
  }

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={{ marginTop: 10, color: "#6B7280" }}>
          {t("common.loading") }
        </Text>
      </View>
    )
  }

  if (!worker) {
    return (
      <View style={styles.centerContainer}>
        <Text style={{ marginBottom: 12, color: "#6B7280" }}>
          {t("common.somethingWentWrong")}
        </Text>
        <TouchableOpacity
          onPress={() => void loadWorker()}
          style={{
            paddingHorizontal: 16,
            paddingVertical: 10,
            borderRadius: 8,
            backgroundColor: "#2563EB",
          }}
        >
          <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>
            {t("common.retry")}
          </Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#F3F4F6" }}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Header Bar with Back Button */}
        <View style={styles.headerBar}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
          >
            <Feather name="arrow-left" size={24} color="#111827" />
          </TouchableOpacity>
          <View style={styles.headerTextContainer}>
            <Text style={styles.heading}>
              {t("workers.workerDetailsTitle") }
            </Text>
            <Text style={styles.subHeading}>
              {t("workers.workerDetailsSubtitle") }
            </Text>
          </View>
        </View>

        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={34} color="#2563EB" />
          </View>
          <Text style={styles.name}>{worker.name}</Text>
          <Text style={styles.role}>
            {localizeWorkerRole(worker.role, t)}
          </Text>

          <View
            style={[
              styles.statusBadge,
              { backgroundColor: worker.active ? "#DCFCE7" : "#FEE2E2" }
            ]}
          >
            <Text
              style={{
                color: worker.active ? "#16A34A" : "#DC2626",
                fontWeight: "700"
              }}
            >
              {worker.active
                ? t("workers.active")
                : t("workers.inactive") }
            </Text>
          </View>
        </View>

        {/* Contact Info */}
        <View style={styles.infoCard}>
          <Text style={styles.sectionTitle}>
            {t("workers.contactInfo") }
          </Text>
          <Text style={styles.label}>{t("workers.placeholders.phone") }</Text>
          <Text style={styles.value}>{worker.phone}</Text>
        </View>

        {/* Login History */}
        <View style={styles.infoCard}>
          <Text style={styles.sectionTitle}>
            {t("workers.loginActivity") }
          </Text>

          {(worker.loginHistory || []).slice(0, 3).map((item: any, index: number) => (
            <View key={index} style={styles.historyRow}>
              <Ionicons name="time-outline" size={18} color="#6B7280" />
              <Text style={styles.historyText}>
                {item.date} • {item.time}
              </Text>
            </View>
          ))}

          <TouchableOpacity
            onPress={() => navigation.navigate("LoginHistory", { worker })}
          >
            <Text style={styles.viewAll}>
              {t("workers.viewHistory") }
            </Text>
          </TouchableOpacity>
        </View>

        {/* Action Buttons */}
        <TouchableOpacity
          style={styles.primaryBtn}
          activeOpacity={0.8}
          onPress={() => navigation.navigate("AddWorker", { worker })}
        >
          <MaterialIcons name="edit" size={20} color="white" />
          <Text style={styles.btnText}>
            {t("workers.editWorker") }
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.orangeBtn}
          activeOpacity={0.8}
          onPress={() => setPinModalVisible(true)}
        >
          <MaterialIcons name="lock-reset" size={20} color="white" />
          <Text style={styles.btnText}>
            {t("workers.changePin") }
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.redBtn}
          activeOpacity={0.8}
          onPress={async () => {
            try {
              await updateWorkerStatus(worker.workerId, !worker.active)
              await loadWorker()
            } catch {
              Alert.alert(
                t("common.errorTitle") ,
                t("workers.statusError")
              )
            }
          }}
        >
          <MaterialIcons name="block" size={20} color="white" />
          <Text style={styles.btnText}>
            {worker.active
              ? t("workers.deactivate")
              : t("workers.activate") }
          </Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Cross-Platform PIN Reset Modal */}
      <Modal visible={pinModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {t("workers.changePin") }
            </Text>

            <TextInput
              placeholder={t("workers.placeholders.pin") }
              style={styles.modalInput}
              value={newPin}
              onChangeText={(val) => setNewPin(val.replace(/[^0-9]/g, ""))}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={4}
            />

            <TextInput
              placeholder={t("workers.placeholders.confirmPin") }
              style={styles.modalInput}
              value={confirmNewPin}
              onChangeText={(val) => setConfirmNewPin(val.replace(/[^0-9]/g, ""))}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={4}
            />

            {!!pinError && <Text style={styles.modalError}>{pinError}</Text>}

            <View style={styles.modalActionRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => {
                  setPinModalVisible(false)
                  setPinError("")
                  setNewPin("")
                  setConfirmNewPin("")
                }}
              >
                <Text style={styles.modalCancelText}>
                  {t("common.cancel") }
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalSubmitBtn}
                onPress={handleResetPin}
              >
                <Text style={styles.modalSubmitText}>
                  {t("common.save") }
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    padding: 16
  },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    marginTop: 10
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
  headerTextContainer: {
    flex: 1
  },
  heading: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#111827"
  },
  subHeading: {
    color: "#6B7280",
    fontSize: 13,
    marginTop: 2
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center"
  },
  profileCard: {
    backgroundColor: "white",
    borderRadius: 24,
    padding: 24,
    alignItems: "center"
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center"
  },
  name: {
    fontSize: 22,
    fontWeight: "700",
    marginTop: 14
  },
  role: {
    color: "#6B7280",
    marginTop: 4
  },
  statusBadge: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    marginTop: 14
  },
  infoCard: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 18,
    marginTop: 16
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 12
  },
  label: {
    color: "#6B7280"
  },
  value: {
    fontWeight: "600",
    marginTop: 4
  },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10
  },
  historyText: {
    marginLeft: 8,
    color: "#374151"
  },
  viewAll: {
    color: "#2563EB",
    fontWeight: "700",
    marginTop: 10
  },
  primaryBtn: {
    backgroundColor: "#2563EB",
    marginTop: 20,
    borderRadius: 18,
    padding: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center"
  },
  orangeBtn: {
    backgroundColor: "#F59E0B",
    marginTop: 12,
    borderRadius: 18,
    padding: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center"
  },
  redBtn: {
    backgroundColor: "#DC2626",
    marginTop: 12,
    borderRadius: 18,
    padding: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center"
  },
  btnText: {
    color: "white",
    fontWeight: "700",
    marginLeft: 8
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20
  },
  modalCard: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 20,
    padding: 20
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 16,
    color: "#111827"
  },
  modalInput: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    fontSize: 15
  },
  modalError: {
    color: "#DC2626",
    fontSize: 12,
    marginBottom: 10,
    fontWeight: "500"
  },
  modalActionRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 8
  },
  modalCancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginRight: 8
  },
  modalCancelText: {
    color: "#6B7280",
    fontWeight: "600"
  },
  modalSubmitBtn: {
    backgroundColor: "#2563EB",
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10
  },
  modalSubmitText: {
    color: "white",
    fontWeight: "700"
  }
})