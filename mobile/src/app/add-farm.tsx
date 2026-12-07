import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ApiError } from '@/api/client';
import { useFarms, useSaveFarm } from '@/api/hooks';
import type { Farm, Irrigation, SoilType } from '@/api/types';
import { AppText, Button, Choice, Field, Loading, Notice, Screen, useErrorText } from '@/components/ui';
import { parseNumber } from '@/format';

const IRRIGATION: Irrigation[] = ['rainfed', 'canal', 'borewell', 'drip', 'sprinkler'];
const SOILS: (SoilType | 'unknown')[] = ['black', 'red', 'alluvial', 'clay', 'loamy', 'sandy', 'laterite', 'unknown'];

/** Adds a farm, or edits one when opened with `farmId`. */
export default function AddFarm() {
  const { farmId } = useLocalSearchParams<{ farmId?: string }>();
  const farms = useFarms();
  if (!farmId) return <FarmForm />;
  const farm = farms.data?.find((f) => f.id === farmId);
  return farm ? <FarmForm farm={farm} /> : <Loading />;
}

function FarmForm({ farm }: { farm?: Farm }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const save = useSaveFarm();
  const [name, setName] = useState(farm?.name ?? '');
  const [area, setArea] = useState(farm ? String(farm.area_acres) : '');
  const [irrigation, setIrrigation] = useState<Irrigation>(farm?.irrigation ?? 'rainfed');
  const [soil, setSoil] = useState<SoilType | 'unknown'>(farm?.soil_type ?? 'unknown');
  const acres = parseNumber(area);
  const error = save.error instanceof ApiError ? save.error.code : save.error ? 'generic' : null;

  async function submit() {
    await save.mutateAsync({ id: farm?.id, name: name.trim(), area_acres: acres, irrigation, soil_type: soil === 'unknown' ? null : soil });
    router.back();
  }

  return (
    <Screen title={t(farm ? 'farm.editFarm' : 'farm.addFarm')}>
      <Field label={`${t('farm.farmName')} ${t('common.optional')}`} value={name} onChangeText={setName} />
      <Field label={t('onboarding.farmSize')} value={area} onChangeText={setArea} keyboardType="decimal-pad" />
      <AppText variant="bodyStrong">{t('onboarding.waterSource')}</AppText>
      <Choice options={IRRIGATION.map((v) => ({ value: v, label: t(`irrigation.${v}`) }))} value={irrigation} onChange={setIrrigation} />
      <AppText variant="bodyStrong">{t('farm.soilType')}</AppText>
      <Choice options={SOILS.map((v) => ({ value: v, label: t(`soil.${v}`) }))} value={soil} onChange={setSoil} />
      {error ? <Notice tone="danger">{errorText(error)}</Notice> : null}
      <Button label={t('common.save')} icon="content-save" onPress={() => submit().catch(() => undefined)}
              disabled={!(acres > 0)} loading={save.isPending} />
    </Screen>
  );
}
