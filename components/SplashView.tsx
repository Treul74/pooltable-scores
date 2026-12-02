import { Image } from 'expo-image';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function SplashView() {
    const insets = useSafeAreaInsets();

    return (
        <View style={styles.container}>
            <View style={styles.content}>
                <Image
                    source={require('../assets/images/icon.png')}
                    style={styles.logo}
                    contentFit="contain"
                />

                <ActivityIndicator
                    size="small"
                    color="#000000"
                    style={styles.loader}
                />
            </View>

            <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 20) }]}>
                <Text style={styles.footerText}>Loading your matches...</Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#ffffff',
        alignItems: 'center',
        justifyContent: 'center',
    },
    content: {
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
    },
    logo: {
        width: 200,
        height: 200,
    },
    attributionText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#000000',
        marginTop: -10, // Adjust based on logo whitespace
        letterSpacing: 0.5,
    },
    loader: {
        marginTop: 20,
    },
    footer: {
        position: 'absolute',
        bottom: 0,
        width: '100%',
        alignItems: 'center',
    },
    footerText: {
        fontSize: 12,
        color: '#666666',
        fontWeight: '500',
    },
});
