import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Alert, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import Card from '../components/Card';
import Input from '../components/Input';
import Button from '../components/Button';
import Loader from '../components/Loader';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { setInputData, setRecommendation, setLoading } from '../store/slices/cropSlice';
import { getDynamicCropRecommendations } from '../services/cropDatabase';

// Quick presets for common soil types
const SOIL_PRESETS = [
  {
    name: 'Alluvial',
    icon: 'water',
    values: { n: '80', p: '40', k: '40', ph: '7.0' }
  },
  {
    name: 'Black',
    icon: 'earth',
    values: { n: '60', p: '30', k: '50', ph: '7.5' }
  },
  {
    name: 'Red',
    icon: 'flame',
    values: { n: '40', p: '20', k: '30', ph: '6.0' }
  },
  {
    name: 'Laterite',
    icon: 'layers',
    values: { n: '35', p: '15', k: '25', ph: '5.5' }
  },
];

export default function CropScreen() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { inputData, recommendation, loading } = useAppSelector((state) => state.crop);
  const [formData, setFormData] = useState(inputData);
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);

  const applyPreset = (preset: typeof SOIL_PRESETS[0]) => {
    setFormData({
      ...formData,
      ...preset.values
    });
    setSelectedPreset(preset.name);
  };

  const validateInput = (value: string, min: number, max: number): boolean => {
    const num = parseFloat(value);
    return !isNaN(num) && num >= min && num <= max;
  };

  const getValidationStatus = () => {
    const errors: string[] = [];

    if (formData.n && !validateInput(formData.n, 0, 140)) {
      errors.push('Nitrogen should be 0-140 kg/ha');
    }
    if (formData.p && !validateInput(formData.p, 0, 145)) {
      errors.push('Phosphorus should be 0-145 kg/ha');
    }
    if (formData.k && !validateInput(formData.k, 0, 205)) {
      errors.push('Potassium should be 0-205 kg/ha');
    }
    if (formData.temperature && !validateInput(formData.temperature, 0, 50)) {
      errors.push('Temperature should be 0-50°C');
    }
    if (formData.humidity && !validateInput(formData.humidity, 0, 100)) {
      errors.push('Humidity should be 0-100%');
    }
    if (formData.ph && !validateInput(formData.ph, 0, 14)) {
      errors.push('pH should be 0-14');
    }
    if (formData.rainfall && !validateInput(formData.rainfall, 0, 3000)) {
      errors.push('Rainfall should be 0-3000 mm');
    }

    return errors;
  };

  const handleGetRecommendation = () => {
    // Validate inputs
    if (!formData.n || !formData.p || !formData.k || !formData.temperature ||
      !formData.humidity || !formData.ph || !formData.rainfall) {
      Alert.alert(t('common.missingInfo'), t('common.pleaseFillAll'));
      return;
    }

    const errors = getValidationStatus();
    if (errors.length > 0) {
      Alert.alert(t('common.error'), errors.join('\n'));
      return;
    }

    dispatch(setLoading(true));
    dispatch(setInputData(formData));

    // Use dynamic crop recommendation algorithm with comprehensive database (no API calls)
    try {
      const recommendations = getDynamicCropRecommendations(formData, 5);

      if (recommendations && recommendations.length > 0) {
        // Use the top recommendation
        const topRecommendation = recommendations[0];
        dispatch(setRecommendation({
          cropName: topRecommendation.crop,
          cropNameTamil: '',
          confidence: topRecommendation.confidence,
          description: topRecommendation.description,
          descriptionTamil: '',
        }));
      } else {
        // Fallback if no recommendations found
        Alert.alert(
          t('common.error'),
          'No suitable crops found for these conditions. Try adjusting the values.'
        );
      }
    } catch (error) {
      Alert.alert(
        t('common.error'),
        'Unable to process recommendation. Please try again.'
      );
    } finally {
      dispatch(setLoading(false));
    }
  };

  if (loading) {
    return <Loader />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('crop.title')}</Text>
          <Text style={styles.subtitle}>{t('crop.subtitle')}</Text>
        </View>

        {/* Quick Presets */}
        <Card>
          <Text style={styles.presetTitle}>Quick Soil Presets</Text>
          <Text style={styles.presetSubtitle}>Select your soil type to auto-fill values</Text>
          <View style={styles.presetGrid}>
            {SOIL_PRESETS.map((preset) => (
              <TouchableOpacity
                key={preset.name}
                style={[
                  styles.presetButton,
                  selectedPreset === preset.name && styles.presetButtonActive
                ]}
                onPress={() => applyPreset(preset)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={preset.icon as any}
                  size={24}
                  color={selectedPreset === preset.name ? '#22c55e' : '#9aa9b8'}
                />
                <Text style={[
                  styles.presetText,
                  selectedPreset === preset.name && styles.presetTextActive
                ]}>
                  {preset.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Card>

        {/* Input Form */}
        <Card>
          <Text style={styles.sectionTitle}>Soil Nutrients (kg/ha)</Text>
          <Input
            label={t('crop.nValue')}
            value={formData.n}
            onChangeText={(text) => setFormData({ ...formData, n: text })}
            keyboardType="numeric"
            placeholder={t('crop.enterNitrogen')}
            helperText="Range: 0-140 kg/ha"
            leftIcon="leaf"
          />
          <Input
            label={t('crop.pValue')}
            value={formData.p}
            onChangeText={(text) => setFormData({ ...formData, p: text })}
            keyboardType="numeric"
            placeholder={t('crop.enterPhosphorus')}
            helperText="Range: 0-145 kg/ha"
            leftIcon="flower"
          />
          <Input
            label={t('crop.kValue')}
            value={formData.k}
            onChangeText={(text) => setFormData({ ...formData, k: text })}
            keyboardType="numeric"
            placeholder={t('crop.enterPotassium')}
            helperText="Range: 0-205 kg/ha"
            leftIcon="nutrition"
          />

          <Text style={[styles.sectionTitle, { marginTop: 16 }]}>Environmental Conditions</Text>
          <Input
            label={t('crop.temperature')}
            value={formData.temperature}
            onChangeText={(text) => setFormData({ ...formData, temperature: text })}
            keyboardType="numeric"
            placeholder={t('crop.enterTemperature')}
            helperText="Range: 0-50°C"
            leftIcon="thermometer"
          />
          <Input
            label={t('crop.humidity')}
            value={formData.humidity}
            onChangeText={(text) => setFormData({ ...formData, humidity: text })}
            keyboardType="numeric"
            placeholder={t('crop.enterHumidity')}
            helperText="Range: 0-100%"
            leftIcon="water"
          />
          <Input
            label={t('crop.ph')}
            value={formData.ph}
            onChangeText={(text) => setFormData({ ...formData, ph: text })}
            keyboardType="numeric"
            placeholder={t('crop.enterPh')}
            helperText="Range: 0-14 (7 is neutral)"
            leftIcon="flask"
          />
          <Input
            label={t('crop.rainfall')}
            value={formData.rainfall}
            onChangeText={(text) => setFormData({ ...formData, rainfall: text })}
            keyboardType="numeric"
            placeholder={t('crop.enterRainfall')}
            helperText="Range: 0-3000 mm/year"
            leftIcon="rainy"
          />
          <Button
            title={t('crop.getRecommendation')}
            onPress={handleGetRecommendation}
            icon="sparkles"
            size="large"
            style={{ marginTop: 16 }}
          />
        </Card>

        {recommendation && (
          <Card elevation="high">
            <View style={styles.resultHeader}>
              <Ionicons name="checkmark-circle" size={28} color="#22c55e" />
              <Text style={styles.resultTitle}>{t('crop.recommended')}</Text>
            </View>
            <Text style={styles.cropName}>{recommendation.cropName}</Text>
            <View style={styles.confidenceBadge}>
              <Ionicons name="analytics" size={16} color="#38bdf8" />
              <Text style={styles.confidenceText}>
                {t('crop.confidence')}: {recommendation.confidence}%
              </Text>
            </View>
            <View style={styles.descriptionBox}>
              <Text style={styles.descriptionTitle}>{t('crop.description')}</Text>
              <Text style={styles.description}>{recommendation.description}</Text>
            </View>
          </Card>
        )}

        <View style={{ height: 20 }} />
      </ScrollView>
    </SafeAreaView>
  );
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    backgroundColor: '#22c55e',
    padding: 20,
    paddingTop: 20,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#e6f7ff',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#ffffff',
    fontWeight: '500',
  },
  presetTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#e6f7ff',
    marginBottom: 4,
  },
  presetSubtitle: {
    fontSize: 12,
    color: '#9aa9b8',
    marginBottom: 16,
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  presetButton: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#071837',
    borderWidth: 1,
    borderColor: '#11324a',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    gap: 8,
  },
  presetButtonActive: {
    borderColor: '#22c55e',
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
  },
  presetText: {
    fontSize: 14,
    color: '#9aa9b8',
    fontWeight: '500',
  },
  presetTextActive: {
    color: '#22c55e',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#e6f7ff',
    marginBottom: 16,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  resultTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#e6f7ff',
  },
  cropName: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#38bdf8',
    marginBottom: 16,
  },
  confidenceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#071837',
    borderWidth: 1,
    borderColor: '#11324a',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginBottom: 16,
  },
  confidenceText: {
    color: '#38bdf8',
    fontWeight: '600',
  },
  descriptionBox: {
    backgroundColor: '#071837',
    padding: 16,
    borderRadius: 8,
  },
  descriptionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#e6f7ff',
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: '#9aa9b8',
    lineHeight: 20,
  },
});

