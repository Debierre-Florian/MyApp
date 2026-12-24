import DateTimePicker from '@react-native-community/datetimepicker';

export interface ChoixDateProps {
  value: Date;
  onChange: (date: Date) => void;
  onClose: () => void;
}

export default function ChoixDate({ value, onChange, onClose }: ChoixDateProps) {
  return (
    <DateTimePicker
      value={value}
      mode="date"
      display="default"
      onChange={(event, date) => {
        onClose();
        if (event.type === 'set' && date) onChange(date);
      }}
    />
  );
}
