import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

interface EmptyStateProps {
    icon?: string;
    title: string;
    description?: string;
    actionText?: string;
    onAction?: () => void;
    variant?: 'default' | 'error' | 'offline';
}

export default function EmptyState({
    icon = 'leaf',
    title,
    description,
    actionText,
    onAction,
    variant = 'default',
}: EmptyStateProps) {
    const getColors = () => {
        switch (variant) {
            case 'error':
                return {
                    iconBg: 'rgba(239, 68, 68, 0.15)',
                    iconColor: '#ef4444',
                    gradient: ['#ef4444', '#dc2626'] as const,
                };
            case 'offline':
                return {
                    iconBg: 'rgba(245, 158, 11, 0.15)',
                    iconColor: '#f59e0b',
                    gradient: ['#f59e0b', '#d97706'] as const,
                };
            default:
                return {
                    iconBg: 'rgba(34, 197, 94, 0.15)',
                    iconColor: '#22c55e',
                    gradient: ['#22c55e', '#16a34a'] as const,
                };
        }
    };

    const colors = getColors();

    return (
        <View style={styles.container}>
            <View style={[styles.iconContainer, { backgroundColor: colors.iconBg }]}>
                <Ionicons name={icon as any} size={48} color={colors.iconColor} />
            </View>

            <Text style={styles.title}>{title}</Text>

            {description && (
                <Text style={styles.description}>{description}</Text>
            )}

            {actionText && onAction && (
                <TouchableOpacity
                    style={styles.actionButton}
                    onPress={onAction}
                    activeOpacity={0.8}
                >
                    <LinearGradient
                        colors={colors.gradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.actionGradient}
                    >
                        <Text style={styles.actionText}>{actionText}</Text>
                        <Ionicons name="arrow-forward" size={18} color="#ffffff" />
                    </LinearGradient>
                </TouchableOpacity>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 32,
    },
    iconContainer: {
        width: 100,
        height: 100,
        borderRadius: 50,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
    },
    title: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#E6F7FF',
        textAlign: 'center',
        marginBottom: 8,
    },
    description: {
        fontSize: 14,
        color: '#9aa9b8',
        textAlign: 'center',
        lineHeight: 22,
        paddingHorizontal: 16,
        marginBottom: 20,
    },
    actionButton: {
        borderRadius: 12,
        overflow: 'hidden',
        marginTop: 8,
    },
    actionGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 14,
        paddingHorizontal: 24,
        gap: 8,
    },
    actionText: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '600',
    },
});
