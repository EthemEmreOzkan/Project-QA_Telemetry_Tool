import { Text, View } from 'react-native';
import { screen as s } from '../config/screenStyles';

interface TrendCardProps {
  label: string;
  value: string;
  unit?: string;
  values?: number[];
}

export default function TrendCard({ label, value, unit, values }: TrendCardProps) {
  const samples = values?.slice(-30) ?? [];
  const high = Math.max(1, ...samples);

  return (
    <View style={[s.card, s.grow]}>
      <Text style={s.label}>{label}</Text>
      <Text style={s.name} adjustsFontSizeToFit numberOfLines={1}>
        {value} <Text style={s.label}>{unit}</Text>
      </Text>
      {values ? (
        <View style={s.trend}>
          {samples.map((sample, index) => (
            <View
              key={index}
              style={[s.bar, { height: Math.max(2, (sample / high) * 34) }]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}
