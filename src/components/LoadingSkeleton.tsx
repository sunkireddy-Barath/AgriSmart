import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Easing, ViewStyle } from 'react-native';

interface LoadingSkeletonProps {
    width?: number | string;
    height?: number;
    borderRadius?: number;
    style?: ViewStyle;
}

function SkeletonItem({ width = '100%', height = 20, borderRadius = 8, style }: LoadingSkeletonProps) {
    const pulseAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const animation = Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, {
                    toValue: 1,
                    duration: 1000,
                    easing: Easing.ease,
                    useNativeDriver: true,
                }),
                Animated.timing(pulseAnim, {
                    toValue: 0,
                    duration: 1000,
                    easing: Easing.ease,
                    useNativeDriver: true,
                }),
            ])
        );
        animation.start();
        return () => animation.stop();
    }, [pulseAnim]);

    const opacity = pulseAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0.3, 0.7],
    });

    return (
        <Animated.View
            style={[
                styles.skeleton,
                {
                    width: width as any,
                    height,
                    borderRadius,
                    opacity,
                },
                style,
            ]}
        />
    );
}

// Pre-built skeleton layouts for common use cases
export function CardSkeleton() {
    return (
        <View style={styles.cardContainer}>
            <SkeletonItem width={56} height={56} borderRadius={28} />
            <View style={styles.cardContent}>
                <SkeletonItem width="60%" height={20} style={{ marginBottom: 8 }} />
                <SkeletonItem width="40%" height={14} />
            </View>
        </View>
    );
}

export function WeatherSkeleton() {
    return (
        <View style={styles.weatherContainer}>
            <View style={styles.weatherHeader}>
                <SkeletonItem width={80} height={80} borderRadius={40} />
                <View style={styles.weatherInfo}>
                    <SkeletonItem width={100} height={40} style={{ marginBottom: 8 }} />
                    <SkeletonItem width={80} height={20} />
                </View>
            </View>
            <View style={styles.weatherStats}>
                <SkeletonItem width="30%" height={60} borderRadius={12} />
                <SkeletonItem width="30%" height={60} borderRadius={12} />
                <SkeletonItem width="30%" height={60} borderRadius={12} />
            </View>
        </View>
    );
}

export function ForecastSkeleton() {
    return (
        <View style={styles.forecastContainer}>
            {[1, 2, 3, 4].map((_, index) => (
                <View key={index} style={styles.forecastItem}>
                    <SkeletonItem width={50} height={14} />
                    <SkeletonItem width={32} height={32} borderRadius={16} style={{ marginVertical: 8 }} />
                    <SkeletonItem width={40} height={18} />
                </View>
            ))}
        </View>
    );
}

export function ListItemSkeleton() {
    return (
        <View style={styles.listItem}>
            <SkeletonItem width={40} height={40} borderRadius={20} />
            <View style={styles.listContent}>
                <SkeletonItem width="70%" height={16} style={{ marginBottom: 6 }} />
                <SkeletonItem width="50%" height={12} />
            </View>
        </View>
    );
}

export function ServiceGridSkeleton() {
    return (
        <View style={styles.serviceGrid}>
            {[1, 2, 3, 4, 5, 6].map((_, index) => (
                <SkeletonItem
                    key={index}
                    width="47%"
                    height={180}
                    borderRadius={16}
                    style={{ marginBottom: 12 }}
                />
            ))}
        </View>
    );
}

export default SkeletonItem;

const styles = StyleSheet.create({
    skeleton: {
        backgroundColor: '#1a3a5c',
    },
    cardContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        backgroundColor: '#071837',
        borderRadius: 16,
        marginVertical: 8,
    },
    cardContent: {
        flex: 1,
        marginLeft: 16,
    },
    weatherContainer: {
        padding: 16,
    },
    weatherHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 20,
    },
    weatherInfo: {
        marginLeft: 20,
    },
    weatherStats: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    forecastContainer: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        paddingVertical: 16,
    },
    forecastItem: {
        alignItems: 'center',
    },
    listItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#11324a',
    },
    listContent: {
        flex: 1,
        marginLeft: 12,
    },
    serviceGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        padding: 16,
    },
});
