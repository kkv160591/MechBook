import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Alert,
} from "react-native"
import { useState } from "react"
import { MaterialIcons, Feather } from "@expo/vector-icons"
import { useNavigation } from "@react-navigation/native"
import { useAuth } from "../../context/AuthContext"
import { useTranslation } from "../../context/LanguageContext"

export default function SettingsScreen() {
  const navigation: any = useNavigation()
  const { user, logout } = useAuth()
  const { t } = useTranslation()

  const [logoutVisible, setLogoutVisible] = useState(false)

  // Role check
  const isWorker = user?.role?.toLowerCase() === "worker"

  const supportSection = {
    title: t("settings.sections.support"),
    items: [
      {
        title: t("settings.items.help.title"),
        subtitle: t("settings.items.help.subtitle"),
        icon: "help-outline",
        screen: "Help"
      }
    ]
  }

  // Raw full settings list (for Owners)
  const allSections = [
    {
      title: t("settings.sections.garage") ,
      items: [
        {
          title: t("settings.items.garageProfile.title") ,
          subtitle:
            t("settings.items.garageProfile.subtitle") ,
          icon: "storefront",
          screen: "GarageProfile"
        }
      ]
    },
    {
      title: t("settings.sections.operations") ,
      items: [
        {
          title: t("settings.items.workers.title") ,
          subtitle:
            t("settings.items.workers.subtitle") ,
          icon: "people",
          screen: "Workers"
        },
        {
          title: t("settings.items.serviceTypes.title") ,
          subtitle:
            t("settings.items.serviceTypes.subtitle") ,
          icon: "build",
          screen: "ServiceTypes"
        },
        {
          title:
            t("settings.items.notifications.title") ,
          subtitle:
            t("settings.items.notifications.subtitle") ,
          icon: "notifications",
          screen: "NotificationSettings"
        }
      ]
    },
    {
      title: t("settings.sections.billing") ,
      items: [
        {
          title: t("settings.items.gstConfig.title") ,
          subtitle:
            t("settings.items.gstConfig.subtitle") ,
          icon: "receipt-long",
          screen: "GSTConfig"
        },
        {
          title:
            t("settings.items.invoiceSettings.title") ,
          subtitle:
            t("settings.items.invoiceSettings.subtitle") ,
          icon: "description",
          screen: "InvoiceSettings"
        }
      ]
    },
    {
      title: t("settings.sections.dataAccount") ,
      items: [
        {
          title: t("settings.items.plan.title") ,
          subtitle:
            t("settings.items.plan.subtitle") ,
          icon: "workspace-premium",
          screen: "PlanUsage"
        },
        {
          title: t("settings.items.language.title") ,
          subtitle:
            t("settings.items.language.subtitle") ,
          icon: "language",
          screen: "Language"
        }
      ]
    }
  ]

  // Filter sections if user is a Worker
  const sections = isWorker
    ? [
        {
          title: t("settings.sections.preferences") ,
          items: [
            {
              title: t("settings.items.language.title") ,
              subtitle:
                t("settings.items.language.subtitle") ,
              icon: "language",
              screen: "Language"
            }
          ]
        },
        supportSection
      ]
    : [...allSections, supportSection]

  const handleLogout = () => {
    setLogoutVisible(true)
  }

  const confirmLogout = async () => {
    try {
      setLogoutVisible(false)
      await logout()
    } catch {
      console.error("[Settings] Failed to log out.")
      Alert.alert(
        t("common.errorTitle"),
        t("common.somethingWentWrong")
      )
    }
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* HEADER WITH PROFILE BADGE */}
      <View style={styles.header}>
        <Text style={styles.title}>{t("settings.title") }</Text>
        <Text style={styles.subtitle}>
          {isWorker
            ? t("settings.workerSubtitle")
            : t("settings.subtitle") }
        </Text>
      </View>

      {/* SETTINGS SECTIONS */}
      {sections.map((section) => (
        <View key={section.title} style={styles.section}>
          <Text style={styles.sectionTitle}>{section.title}</Text>

          <View style={styles.sectionCard}>
            {section.items.map((item, index) => (
              <View key={item.title}>
                <TouchableOpacity
                  style={styles.menuItem}
                  activeOpacity={0.7}
                  onPress={() => navigation.navigate(item.screen)}
                >
                  <View style={styles.iconBox}>
                    <MaterialIcons
                      name={item.icon as any}
                      size={22}
                      color="#2563EB"
                    />
                  </View>

                  <View style={styles.textContainer}>
                    <Text style={styles.menuTitle}>{item.title}</Text>
                    <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
                  </View>

                  <Feather name="chevron-right" size={20} color="#9CA3AF" />
                </TouchableOpacity>

                {index < section.items.length - 1 && (
                  <View style={styles.divider} />
                )}
              </View>
            ))}
          </View>
        </View>
      ))}

      {/* LOGOUT */}
      <View style={styles.logoutSection}>
        <Text style={styles.sectionTitle}>
          {t("settings.sections.account") }
        </Text>

        <TouchableOpacity
          style={styles.logoutCard}
          activeOpacity={0.7}
          onPress={handleLogout}
        >
          <View style={styles.logoutIconBox}>
            <MaterialIcons name="logout" size={22} color="#DC2626" />
          </View>

          <View style={styles.textContainer}>
            <Text style={styles.logoutTitle}>
              {t("settings.logout.title") }
            </Text>
            <Text style={styles.logoutSubtitle}>
              {t("settings.logout.subtitle") }
            </Text>
          </View>

          <Feather name="chevron-right" size={20} color="#F87171" />
        </TouchableOpacity>
      </View>

      <View style={styles.bottomSpace} />

      {/* CONFIRMATION MODAL */}
      <Modal
        visible={logoutVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setLogoutVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.logoutModal}>
            <View style={styles.modalIcon}>
              <MaterialIcons name="logout" size={28} color="#DC2626" />
            </View>

            <Text style={styles.modalTitle}>
              {t("settings.logout.modalTitle") }
            </Text>

            <Text style={styles.modalMessage}>
              {t("settings.logout.modalMessage") }
            </Text>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelButton}
                activeOpacity={0.8}
                onPress={() => setLogoutVisible(false)}
              >
                <Text style={styles.cancelButtonText}>
                  {t("common.cancel") }
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.confirmButton}
                activeOpacity={0.8}
                onPress={confirmLogout}
              >
                <Text style={styles.confirmButtonText}>
                  {t("settings.logout.confirm") }
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6"
  },
  content: {
    padding: 18,
    paddingBottom: 40
  },
  header: {
    marginBottom: 22
  },
  title: {
    fontSize: 30,
    fontWeight: "bold",
    color: "#111827"
  },
  subtitle: {
    color: "#6B7280",
    marginTop: 5,
    fontSize: 14,
    lineHeight: 20
  },
  section: {
    marginBottom: 22
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6B7280",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 9,
    marginLeft: 4
  },
  sectionCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    overflow: "hidden"
  },
  menuItem: {
    minHeight: 78,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 15,
    paddingVertical: 12
  },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 13
  },
  textContainer: {
    flex: 1,
    paddingRight: 10
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827"
  },
  menuSubtitle: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 4,
    lineHeight: 18
  },
  divider: {
    height: 1,
    backgroundColor: "#F3F4F6",
    marginLeft: 74
  },
  logoutSection: {
    marginTop: 2,
    marginBottom: 10
  },
  logoutCard: {
    minHeight: 78,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 15,
    paddingVertical: 12
  },
  logoutIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: "#FEF2F2",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 13
  },
  logoutTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#DC2626"
  },
  logoutSubtitle: {
    fontSize: 13,
    color: "#9CA3AF",
    marginTop: 4,
    lineHeight: 18
  },
  bottomSpace: {
    height: 20
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24
  },
  logoutModal: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 24,
    alignItems: "center"
  },
  modalIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: "#FEF2F2",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16
  },
  modalTitle: {
    fontSize: 21,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 8
  },
  modalMessage: {
    fontSize: 14,
    lineHeight: 21,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 24
  },
  modalActions: {
    width: "100%",
    flexDirection: "row",
    gap: 12
  },
  cancelButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center"
  },
  cancelButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#374151"
  },
  confirmButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#DC2626",
    justifyContent: "center",
    alignItems: "center"
  },
  confirmButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF"
  }
})