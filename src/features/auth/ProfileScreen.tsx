import { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Screen } from '@/components/common/Screen';
import { TextField } from '@/components/common/TextField';
import { useSession } from '@/context/AuthContext';
import { maskPhone } from '@/domain/validation';
import { authenticateAsync, getBiometricAvailability } from '@/services/biometric';
import {
  changePassword,
  isBiometricEnabled,
  setBiometricEnabled,
} from '@/services/auth';
import { colors, radii, spacing, typography } from '@/theme';
import { errorMessage } from '@/utils/errors';

export function ProfileScreen() {
  const { session, signOut, updateUser } = useSession();
  const user = session?.user;

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name ?? '');
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameSaved, setNameSaved] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);

  const [biometricSupported, setBiometricSupported] = useState(false);
  const [biometricLabel, setBiometricLabel] = useState('biometric');
  const [biometricOn, setBiometricOn] = useState(false);

  useEffect(() => {
    getBiometricAvailability().then((availability) => {
      setBiometricSupported(availability.supported && availability.enrolled);
      if (availability.authTypeLabel) setBiometricLabel(availability.authTypeLabel);
    });
    isBiometricEnabled().then(setBiometricOn);
  }, []);

  const saveName = async () => {
    if (savingName) return;
    setNameError(null);
    setNameSaved(false);
    if (!name.trim()) {
      setNameError('Enter your name.');
      return;
    }
    setSavingName(true);
    try {
      await updateUser(name.trim());
      setEditing(false);
      setNameSaved(true);
    } catch (error) {
      setNameError(errorMessage(error, 'Could not save your name.'));
    } finally {
      setSavingName(false);
    }
  };

  const savePassword = async () => {
    if (savingPassword) return;
    setPasswordError(null);
    setPasswordSaved(false);
    if (!currentPassword) {
      setPasswordError('Enter your current password.');
      return;
    }
    setSavingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setShowPassword(false);
      setPasswordSaved(true);
    } catch (error) {
      setPasswordError(errorMessage(error, 'Could not change your password.'));
    } finally {
      setSavingPassword(false);
    }
  };

  const toggleBiometric = async (value: boolean) => {
    if (value) {
      const ok = await authenticateAsync(`Enable ${biometricLabel} unlock`);
      if (!ok) return;
      await setBiometricEnabled(true);
      setBiometricOn(true);
      return;
    }
    await setBiometricEnabled(false);
    setBiometricOn(false);
  };

  return (
    <Screen scroll>
      <Text style={styles.heading}>Profile</Text>

      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Name</Text>
          <Text style={styles.rowValue}>{user?.name ?? '—'}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Phone</Text>
          <Text style={styles.rowValue}>{maskPhone(user?.phone)}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Role</Text>
          <Text style={styles.rowValue}>{user?.role ?? '—'}</Text>
        </View>

        {editing ? (
          <View style={styles.inlineForm}>
            <TextField
              label="New name"
              value={name}
              onChangeText={(value) => {
                setName(value);
                setNameError(null);
              }}
              autoCapitalize="words"
              error={nameError ?? undefined}
            />
            <View style={styles.inlineActions}>
              <Button label="Save" onPress={saveName} loading={savingName} />
              <Button
                label="Cancel"
                variant="ghost"
                onPress={() => {
                  setEditing(false);
                  setName(user?.name ?? '');
                  setNameError(null);
                }}
              />
            </View>
          </View>
        ) : (
          <Button
            label={nameSaved ? 'Name updated' : 'Edit name'}
            variant="secondary"
            onPress={() => {
              setNameSaved(false);
              setName(user?.name ?? '');
              setEditing(true);
            }}
          />
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Security</Text>

        {biometricSupported ? (
          <View style={styles.switchRow}>
            <View style={styles.switchText}>
              <Text style={styles.switchTitle}>{biometricLabel} unlock</Text>
              <Text style={styles.switchSubtitle}>
                Unlock ChamaPay with your device biometrics.
              </Text>
            </View>
            <Switch
              value={biometricOn}
              onValueChange={toggleBiometric}
              trackColor={{ true: colors.primaryDark, false: colors.border }}
              thumbColor={biometricOn ? colors.white : colors.textSecondary}
            />
          </View>
        ) : null}

        {showPassword ? (
          <View style={styles.inlineForm}>
            <TextField
              label="Current password"
              value={currentPassword}
              onChangeText={(value) => {
                setCurrentPassword(value);
                setPasswordError(null);
              }}
              secureTextEntry
              autoCapitalize="none"
              error={passwordError ?? undefined}
            />
            <TextField
              label="New password"
              value={newPassword}
              onChangeText={(value) => {
                setNewPassword(value);
                setPasswordError(null);
              }}
              secureTextEntry
              autoCapitalize="none"
              placeholder="At least 8 characters"
            />
            <View style={styles.inlineActions}>
              <Button label="Update password" onPress={savePassword} loading={savingPassword} />
              <Button
                label="Cancel"
                variant="ghost"
                onPress={() => {
                  setShowPassword(false);
                  setCurrentPassword('');
                  setNewPassword('');
                  setPasswordError(null);
                }}
              />
            </View>
          </View>
        ) : (
          <Button
            label={passwordSaved ? 'Password updated' : 'Change password'}
            variant="secondary"
            onPress={() => {
              setPasswordSaved(false);
              setShowPassword(true);
            }}
          />
        )}
      </View>

      <Button label="Sign out" variant="secondary" onPress={signOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { ...typography.title, color: colors.textPrimary, marginBottom: spacing.xl },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.xl,
    gap: spacing.md,
  },
  cardTitle: { ...typography.heading, color: colors.textPrimary },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowLabel: { ...typography.caption, color: colors.textSecondary },
  rowValue: { ...typography.bodyMedium, color: colors.textPrimary },
  inlineForm: { gap: spacing.md },
  inlineActions: { gap: spacing.sm },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  switchText: { flex: 1, gap: 2 },
  switchTitle: { ...typography.bodyMedium, color: colors.textPrimary },
  switchSubtitle: { ...typography.caption, color: colors.textSecondary },
});
