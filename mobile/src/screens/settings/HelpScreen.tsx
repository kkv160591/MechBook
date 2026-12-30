import { useState } from "react"
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native"
import { Feather, MaterialIcons } from "@expo/vector-icons"
import { useNavigation } from "@react-navigation/native"
import { useAuth } from "../../context/AuthContext"
import { useTranslation } from "../../context/LanguageContext"

const SUPPORT_EMAIL = "kamalanchal36@gmail.com"

export default function HelpScreen() {
  const navigation = useNavigation()
  const { user } = useAuth()
  const { t } = useTranslation()
  const [message, setMessage] = useState("")
  const [contact, setContact] = useState("")
  const questions = ["question1", "question2", "question3", "question4", "question5"]

  const sendSupportEmail = async () => {
    const trimmedMessage = message.trim()
    if (!trimmedMessage) {
      Alert.alert(t("common.errorTitle"), t("help.emptyMessage"))
      return
    }

    const accountDetails = [
      `Role: ${user?.role || "unknown"}`,
      user?.garageName ? `Garage: ${user.garageName}` : "",
      contact.trim() ? `Contact: ${contact.trim()}` : "",
    ].filter(Boolean)

    const body = `${trimmedMessage}\n\n---\n${accountDetails.join("\n")}`
    const emailUrl =
      `mailto:${SUPPORT_EMAIL}` +
      `?subject=${encodeURIComponent(t("help.emailSubject"))}` +
      `&body=${encodeURIComponent(body)}`

    try {
      await Linking.openURL(emailUrl)
      Alert.alert(t("common.successTitle"), t("help.emailDraftReady"))
    } catch (error) {
      console.error("[Help] Failed to open the email app.", error)
      Alert.alert(
        t("help.emailUnavailableTitle"),
        t("help.emailUnavailableMessage")
      )
    }
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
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
          <Text style={styles.title}>{t("help.title")}</Text>
          <Text style={styles.subtitle}>{t("help.subtitle")}</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>{t("help.faqTitle")}</Text>
      {questions.map((item) => (
        <View key={item} style={styles.card}>
          <View style={styles.questionRow}>
            <MaterialIcons
              name="help-outline"
              size={20}
              color="#2563EB"
              style={styles.questionIcon}
            />
            <Text style={styles.question}>{t(`help.${item}`)}</Text>
          </View>
          <Text style={styles.answer}>
            {t(`help.answer${item.slice("question".length)}`)}
          </Text>
        </View>
      ))}

      <View style={styles.aboutCard}>
        <View style={styles.aboutHeading}>
          <MaterialIcons name="info-outline" size={21} color="#2563EB" />
          <Text style={styles.cardTitle}>{t("help.aboutTitle")}</Text>
        </View>
        <Text style={styles.answer}>{t("help.aboutBody")}</Text>
      </View>

      <View style={styles.contactCard}>
        <Text style={styles.cardTitle}>{t("help.contactTitle")}</Text>
        <Text style={styles.answer}>{t("help.contactDescription")}</Text>

        <Text style={styles.fieldLabel}>{t("help.contactFieldLabel")}</Text>
        <TextInput
          style={[styles.input, styles.messageInput]}
          value={message}
          onChangeText={setMessage}
          placeholder={t("help.contactFieldPlaceholder")}
          placeholderTextColor="#9CA3AF"
          multiline
          maxLength={2000}
          textAlignVertical="top"
        />

        <Text style={styles.fieldLabel}>{t("help.contactInfoLabel")}</Text>
        <TextInput
          style={styles.input}
          value={contact}
          onChangeText={setContact}
          placeholder={t("help.contactInfoPlaceholder")}
          placeholderTextColor="#9CA3AF"
          autoCapitalize="none"
          maxLength={254}
        />

        <TouchableOpacity
          style={styles.sendButton}
          activeOpacity={0.8}
          onPress={sendSupportEmail}
        >
          <MaterialIcons name="email" size={19} color="#FFFFFF" />
          <Text style={styles.sendButtonText}>{t("help.sendButton")}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  content: {
    padding: 18,
    paddingBottom: 36,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 22,
    marginTop: 4,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 25,
    fontWeight: "700",
    color: "#111827",
  },
  subtitle: {
    color: "#6B7280",
    marginTop: 3,
    fontSize: 13,
    lineHeight: 19,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6B7280",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 10,
    marginLeft: 4,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
  },
  questionRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  questionIcon: {
    marginRight: 9,
  },
  question: {
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },
  answer: {
    color: "#6B7280",
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
  },
  aboutCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginTop: 8,
    marginBottom: 14,
  },
  aboutHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111827",
  },
  contactCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
  },
  fieldLabel: {
    color: "#374151",
    fontSize: 14,
    fontWeight: "600",
    marginTop: 16,
    marginBottom: 7,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: "#111827",
    fontSize: 15,
    backgroundColor: "#FFFFFF",
  },
  messageInput: {
    minHeight: 120,
  },
  sendButton: {
    minHeight: 50,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 9,
    backgroundColor: "#2563EB",
    borderRadius: 12,
    marginTop: 18,
  },
  sendButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
})
