import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  ActivityIndicator
} from "react-native"

import {
  useState,
  useEffect
} from "react"

import {
  Ionicons,
  MaterialIcons
} from "@expo/vector-icons"

import {
  getBackupSettings,
  runBackup
}
from "../../services/settingsService"
import { useTranslation } from "../../context/LanguageContext"

export default function BackupScreen() {
  const { t } = useTranslation()

  const [backupInfo, setBackupInfo] =
  useState<any>(null)

  const [loading, setLoading] =
  useState(true)

  const [loadFailed, setLoadFailed] =
  useState(false)

  useEffect(() => {

    void loadBackup()

  }, [])

  const loadBackup =
  async () => {
    setLoading(true)
    setLoadFailed(false)

    try {

      const data =
        await getBackupSettings()

      setBackupInfo(data)

    }

    catch {

      console.error("[Backup] Failed to load backup settings.")
      setLoadFailed(true)

    }

    finally {

      setLoading(false)

    }

  }

  const backupNow =
  async () => {

    try {

      const response =
        await runBackup()

      setBackupInfo(
        (prev: any) => ({
          ...prev,
          lastBackup:
            response.lastBackup
        })
      )

      Alert.alert(
        t("common.successTitle"),
        t("staticUI.backup.success")
      )

    }

    catch {

      Alert.alert(
        t("common.errorTitle"),
        t("staticUI.backup.failure")
      )

    }

  }

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    )
  }

  if (!backupInfo) {
    return (
      <View style={styles.loader}>
        <Text style={{ marginBottom: 12 }}>
          {loadFailed
            ? t("staticUI.backup.loadError")
            : t("staticUI.backup.unavailable")}
        </Text>
        <TouchableOpacity
          testID="backup-now-button"
          style={styles.backupBtn}
          onPress={() => void loadBackup()}
        >
          <Text style={styles.backupText}>{t("common.retry")}</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (

    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
    >

      {/* STATUS */}

      <View style={styles.card}>

        <View style={styles.headerRow}>

          <Ionicons
            name="cloud-done"
            size={26}
            color="#2563EB"
          />

          <Text style={styles.title}>
            {t("staticUI.backup.status")}
          </Text>

        </View>

        <Text style={styles.label}>
          {t("staticUI.backup.lastBackup")}
        </Text>

        <Text style={styles.value}>
          {backupInfo.lastBackup}
        </Text>

      </View>

      {/* PLAN */}

      <View style={styles.card}>

        <Text style={styles.label}>
          {t("jobs.currentPlan")}
        </Text>

        <Text style={styles.plan}>
          {backupInfo.plan}
        </Text>

        <Text style={styles.description}>

          {backupInfo.plan === "FREE"
            ? t("staticUI.backup.manualOnly")
            : t("staticUI.backup.automaticEnabled")}

        </Text>

      </View>

      {/* AUTO BACKUP */}

      <View style={styles.card}>

        <Text style={styles.label}>
          {t("staticUI.backup.autoBackup")}
        </Text>

        <Text
          style={[
            styles.value,
            {
              color:
                backupInfo.autoBackupEnabled
                  ? "#16A34A"
                  : "#DC2626"
            }
          ]}
        >

          {backupInfo.autoBackupEnabled
            ? t("staticUI.backup.enabled")
            : t("staticUI.backup.disabled")}

        </Text>

        {backupInfo.autoBackupEnabled && (

          <>
            <Text
              style={[
                styles.label,
                { marginTop: 14 }
              ]}
            >
              {t("staticUI.backup.nextBackup")}
            </Text>

            <Text style={styles.value}>
              {backupInfo.nextBackup}
            </Text>
          </>

        )}

      </View>

      {/* MANUAL BACKUP */}

      <TouchableOpacity
        style={styles.backupBtn}
        onPress={backupNow}
      >

        <MaterialIcons
          name="backup"
          size={22}
          color="white"
        />

        <Text style={styles.backupText}>
          {t("staticUI.backup.run")}
        </Text>

      </TouchableOpacity>

      {/* FUTURE CLOUD INFO */}

      <View style={styles.infoCard}>

        <Ionicons
          name="information-circle"
          size={22}
          color="#2563EB"
        />

        <Text style={styles.infoText}>
          {t("staticUI.backup.cloudNote")}
        </Text>

      </View>

    </ScrollView>

  )

}

const styles = StyleSheet.create({

  loader: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    padding: 16
  },

  card: {
    backgroundColor: "white",
    borderRadius: 18,
    padding: 18,
    marginBottom: 14
  },

  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16
  },

  title: {
    fontSize: 18,
    fontWeight: "700",
    marginLeft: 10
  },

  label: {
    color: "#6B7280",
    marginBottom: 4
  },

  value: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827"
  },

  plan: {
    fontSize: 20,
    fontWeight: "700",
    color: "#2563EB"
  },

  description: {
    marginTop: 8,
    color: "#6B7280"
  },

  backupBtn: {
    backgroundColor: "#2563EB",
    borderRadius: 18,
    padding: 18,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 10
  },

  backupText: {
    color: "white",
    fontWeight: "700",
    marginLeft: 10
  },

  infoCard: {
    backgroundColor: "#EFF6FF",
    borderRadius: 18,
    padding: 16,
    flexDirection: "row",
    marginTop: 16
  },

  infoText: {
    flex: 1,
    marginLeft: 10,
    color: "#1E40AF"
  }

})