
import React, { ReactNode } from "react"
import { View, StyleSheet } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

interface SafeAreaFooterProps {
  children: ReactNode
}

export default function SafeAreaFooter({
  children
}: SafeAreaFooterProps) {
  const insets = useSafeAreaInsets()

  return (
    <View
      style={[
        styles.container,
        {
          paddingBottom: insets.bottom
        }
      ]}
    >
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#FFFFFF"
  }
})
