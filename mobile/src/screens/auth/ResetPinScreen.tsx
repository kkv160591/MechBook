import React, {
  useState
} from "react"

import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator
} from "react-native"

import {
  useNavigation,
  useRoute
} from "@react-navigation/native"

import {
  resetPin
} from "../../services/authService"
import { useTranslation } from "../../context/LanguageContext"


export default function ResetPinScreen() {
  const { t } = useTranslation()

  const navigation: any =
    useNavigation()

  const route: any =
    useRoute()

  const resetToken =
    route.params?.resetToken || ""


  const [newPin, setNewPin] =
    useState("")

  const [confirmPin, setConfirmPin] =
    useState("")

  const [newPinError, setNewPinError] =
    useState("")

  const [confirmPinError, setConfirmPinError] =
    useState("")

  const [loading, setLoading] =
    useState(false)


  const handleNewPinChange =
    (text: string) => {

      const cleaned =
        text.replace(
          /[^0-9]/g,
          ""
        )

      setNewPin(cleaned)

      if (newPinError) {
        setNewPinError("")
      }
    }


  const handleConfirmPinChange =
    (text: string) => {

      const cleaned =
        text.replace(
          /[^0-9]/g,
          ""
        )

      setConfirmPin(cleaned)

      if (confirmPinError) {
        setConfirmPinError("")
      }
    }


  const handleReset =
    async () => {

      let hasError =
        false


      if (!newPin) {

        setNewPinError(
          t("register.validation.pinReq")
        )

        hasError = true

      } else if (
        newPin.length !== 4
      ) {

        setNewPinError(
          t("register.validation.pinLength")
        )

        hasError = true
      }


      if (!confirmPin) {

        setConfirmPinError(
          t("register.validation.pinReq")
        )

        hasError = true

      } else if (
        confirmPin.length !== 4
      ) {

        setConfirmPinError(
          t("register.validation.pinLength")
        )

        hasError = true

      } else if (
        confirmPin !== newPin
      ) {

        setConfirmPinError(
          t("register.validation.pinMismatch")
        )

        hasError = true
      }


      if (hasError) {
        return
      }


      if (!resetToken) {

        Alert.alert(
          t("staticUI.auth.resetPinTitle"),
          t("staticUI.auth.resetSessionExpired")
        )

        navigation.replace(
          "ForgotPin"
        )

        return
      }


      try {

        setLoading(true)


        const data =
          await resetPin(
            resetToken,
            newPin
          )


        if (!data.success) {

          Alert.alert(
            t("staticUI.auth.resetPinTitle"),
            data.message ||
              t("staticUI.auth.unableToReset")
          )

          return
        }


        Alert.alert(
          t("staticUI.auth.resetSuccessTitle"),
          t("staticUI.auth.resetSuccess"),
          [
            {
              text: t("common.ok"),
              onPress: () =>
                navigation.replace(
                  "Login"
                )
            }
          ]
        )

      } catch (error: any) {

        Alert.alert(
          t("staticUI.auth.resetPinTitle"),
          error?.response?.data?.message ||
            t("staticUI.auth.unableToReset")
        )

      } finally {

        setLoading(false)
      }
    }


  return (

    <View style={styles.container}>

      <Text style={styles.title}>
        {t("staticUI.auth.resetPinTitle")}
      </Text>


      <Text style={styles.subtitle}>
        {t("staticUI.auth.resetPinSubtitle")}
      </Text>


      {/* NEW PIN */}

      <View style={styles.inputWrapper}>

        <TextInput
          placeholder={t("staticUI.auth.enterNewPin")}
          value={newPin}
          onChangeText={
            handleNewPinChange
          }
          keyboardType="numeric"
          secureTextEntry
          maxLength={4}
          style={[
            styles.input,
            newPinError
              ? styles.inputError
              : null
          ]}
        />


        {newPinError ? (

          <Text style={styles.errorText}>
            {newPinError}
          </Text>

        ) : null}

      </View>


      {/* CONFIRM PIN */}

      <View style={styles.inputWrapper}>

        <TextInput
          placeholder={t("staticUI.auth.confirmNewPin")}
          value={confirmPin}
          onChangeText={
            handleConfirmPinChange
          }
          keyboardType="numeric"
          secureTextEntry
          maxLength={4}
          style={[
            styles.input,
            confirmPinError
              ? styles.inputError
              : null
          ]}
        />


        {confirmPinError ? (

          <Text style={styles.errorText}>
            {confirmPinError}
          </Text>

        ) : null}

      </View>


      <TouchableOpacity
        style={styles.button}
        onPress={handleReset}
        disabled={loading}
      >

        {loading ? (

          <ActivityIndicator
            color="white"
          />

        ) : (

          <Text style={styles.buttonText}>
            {t("staticUI.auth.resetPinTitle")}
          </Text>

        )}

      </TouchableOpacity>

    </View>
  )
}


const styles =
  StyleSheet.create({

    container: {
      flex: 1,
      justifyContent: "center",
      padding: 24,
      backgroundColor: "#F9FAFB"
    },

    title: {
      fontSize: 30,
      fontWeight: "700",
      textAlign: "center",
      color: "#111827"
    },

    subtitle: {
      textAlign: "center",
      color: "#6B7280",
      marginTop: 10,
      marginBottom: 32
    },

    inputWrapper: {
      marginBottom: 14
    },

    input: {
      backgroundColor: "white",
      borderWidth: 1,
      borderColor: "#E5E7EB",
      borderRadius: 14,
      padding: 16
    },

    inputError: {
      borderColor: "#EF4444",
      backgroundColor: "#FEF2F2"
    },

    errorText: {
      color: "#DC2626",
      fontSize: 12,
      fontWeight: "500",
      marginTop: 4,
      marginLeft: 4
    },

    button: {
      backgroundColor: "#2563EB",
      padding: 18,
      borderRadius: 14,
      marginTop: 6
    },

    buttonText: {
      color: "white",
      textAlign: "center",
      fontWeight: "700",
      fontSize: 16
    }
  })