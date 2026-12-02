import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { SafeScreen } from '@/components/SafeScreen';
import { useAppData } from '@/contexts/AppDataContext';
import type { PlayerProfile } from '@/engine/history';
import { canRemovePlayer, checkPlayerName } from '@/engine/players';
import { useThemeColor } from '@/hooks/useThemeColor';
import { confirmAction } from '@/lib/dialogs';

/** The saved player list: rename players (stats are kept) and delete unused ones. */
export default function PlayersScreen() {
  const { playerProfiles, renamePlayer, removePlayer } = useAppData();
  const [editingId, setEditingId] = useState<string | null>(null);

  const text = useThemeColor({}, 'text');
  const muted = useThemeColor({}, 'neutral500');
  const border = useThemeColor({}, 'cardBorder');

  const players = useMemo(
    () => [...playerProfiles].sort((a, b) => a.name.localeCompare(b.name)),
    [playerProfiles],
  );

  const handleDelete = async (player: PlayerProfile) => {
    const confirmed = await confirmAction({
      title: `Delete ${player.name}?`,
      message: 'They are removed from your saved players.',
      confirmText: 'Delete',
      destructive: true,
    });
    if (confirmed) await removePlayer(player.id);
  };

  return (
    <SafeScreen>
      <View style={[st.header, { borderBottomColor: border }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={st.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <MaterialIcons name="arrow-back" size={24} color={text} />
        </TouchableOpacity>
        <Text style={[st.title, { color: text }]}>Players</Text>
        <View style={st.backBtn} />
      </View>

      <FlatList
        data={players}
        keyExtractor={(p) => p.id}
        contentContainerStyle={st.list}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <Text style={[st.intro, { color: muted }]}>
            Everyone you have added to a game. Renaming keeps their games and balance. Players with
            saved games can&apos;t be deleted.
          </Text>
        }
        ListEmptyComponent={
          <Text style={[st.empty, { color: muted }]}>
            No saved players yet. Players are saved when you start a game with them.
          </Text>
        }
        renderItem={({ item }) =>
          item.id === editingId ? (
            <RenameRow
              player={item}
              players={playerProfiles}
              onSave={async (name) => {
                await renamePlayer(item.id, name);
                setEditingId(null);
              }}
              onCancel={() => setEditingId(null)}
            />
          ) : (
            <PlayerRow
              player={item}
              onRename={() => setEditingId(item.id)}
              onDelete={() => void handleDelete(item)}
            />
          )
        }
      />
    </SafeScreen>
  );
}

function PlayerRow({
  player,
  onRename,
  onDelete,
}: {
  player: PlayerProfile;
  onRename: () => void;
  onDelete: () => void;
}) {
  const text = useThemeColor({}, 'text');
  const muted = useThemeColor({}, 'neutral500');
  const cardBg = useThemeColor({}, 'cardBackground');
  const border = useThemeColor({}, 'cardBorder');
  const danger = useThemeColor({}, 'danger');

  const games = player.totalGamesPlayed;
  const balance = player.tokenBalance;

  return (
    <View style={[st.row, { backgroundColor: cardBg, borderColor: border }]}>
      <View style={st.rowText}>
        <Text style={[st.name, { color: text }]}>{player.name}</Text>
        <Text style={[st.meta, { color: muted }]}>
          {games === 0 ? 'No saved games' : `${games} game${games === 1 ? '' : 's'} · balance ${balance > 0 ? '+' : ''}${balance}`}
        </Text>
      </View>
      <TouchableOpacity onPress={onRename} style={st.iconBtn} accessibilityRole="button" accessibilityLabel={`Rename ${player.name}`}>
        <MaterialIcons name="edit" size={20} color={muted} />
      </TouchableOpacity>
      {canRemovePlayer(player) && (
        <TouchableOpacity onPress={onDelete} style={st.iconBtn} accessibilityRole="button" accessibilityLabel={`Delete ${player.name}`}>
          <MaterialIcons name="delete-outline" size={20} color={danger} />
        </TouchableOpacity>
      )}
    </View>
  );
}

function RenameRow({
  player,
  players,
  onSave,
  onCancel,
}: {
  player: PlayerProfile;
  players: PlayerProfile[];
  onSave: (name: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(player.name);
  const problem = checkPlayerName(players, name, player.id);

  const text = useThemeColor({}, 'text');
  const muted = useThemeColor({}, 'neutral500');
  const cardBg = useThemeColor({}, 'cardBackground');
  const primary = useThemeColor({}, 'primary');
  const warning = useThemeColor({}, 'warning');

  const save = () => {
    if (!problem) void onSave(name);
  };

  return (
    <View style={[st.row, st.editRow, { backgroundColor: cardBg, borderColor: primary }]}>
      <View style={st.rowText}>
        <TextInput
          value={name}
          onChangeText={setName}
          onSubmitEditing={save}
          autoFocus
          selectTextOnFocus
          returnKeyType="done"
          style={[st.input, { color: text }]}
          placeholder="Player name"
          placeholderTextColor={muted}
          underlineColorAndroid="transparent"
          accessibilityLabel={`New name for ${player.name}`}
        />
        {problem === 'taken' && (
          <Text style={[st.meta, { color: warning }]}>Another player already has this name.</Text>
        )}
      </View>
      <TouchableOpacity onPress={onCancel} style={st.iconBtn} accessibilityRole="button" accessibilityLabel="Cancel rename">
        <MaterialIcons name="close" size={20} color={muted} />
      </TouchableOpacity>
      <TouchableOpacity
        onPress={save}
        disabled={problem !== null}
        style={[st.iconBtn, { opacity: problem ? 0.3 : 1 }]}
        accessibilityRole="button"
        accessibilityLabel="Save name"
      >
        <MaterialIcons name="check" size={22} color={primary} />
      </TouchableOpacity>
    </View>
  );
}

const st = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  backBtn: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    flex: 1,
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  list: {
    padding: 16,
    gap: 8,
  },
  intro: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 8,
  },
  empty: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 32,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 4,
  },
  editRow: {
    borderWidth: 1.5,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 15,
    fontWeight: '600',
  },
  meta: {
    fontSize: 12,
  },
  input: {
    fontSize: 15,
    fontWeight: '600',
    paddingVertical: 4,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  iconBtn: {
    padding: 6,
  },
});
