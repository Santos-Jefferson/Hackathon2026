// PeopleTab: a grid of "person" cards. Each card shows a cluster's
// representative face thumbnail and how many photos that person appears in.

import React from 'react';
import {
  FlatList,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { PersonCluster } from './facePipeline';

interface PeopleTabProps {
  people: PersonCluster[];
  onSelectPerson?: (person: PersonCluster) => void;
}

export default function PeopleTab({ people, onSelectPerson }: PeopleTabProps) {
  if (people.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>No people yet</Text>
        <Text style={styles.emptySubtitle}>
          Scan your library to group faces by person.
        </Text>
      </View>
    );
  }

  return (
    <FlatList
      data={people}
      keyExtractor={(item) => String(item.id)}
      numColumns={3}
      contentContainerStyle={styles.grid}
      columnWrapperStyle={styles.row}
      renderItem={({ item, index }) => (
        <TouchableOpacity
          style={styles.card}
          activeOpacity={0.8}
          onPress={() => onSelectPerson?.(item)}
        >
          {item.representativeUri ? (
            <Image source={{ uri: item.representativeUri }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]} />
          )}
          <Text style={styles.name}>Person {index + 1}</Text>
          <Text style={styles.count}>
            {item.faceCount} {item.faceCount === 1 ? 'photo' : 'photos'}
          </Text>
        </TouchableOpacity>
      )}
    />
  );
}

const styles = StyleSheet.create({
  grid: { padding: 12 },
  row: { justifyContent: 'flex-start' },
  card: { flex: 1 / 3, alignItems: 'center', marginBottom: 20 },
  avatar: { width: 92, height: 92, borderRadius: 46, backgroundColor: '#e6e6e6' },
  avatarFallback: { borderWidth: 1, borderColor: '#ccc' },
  name: { marginTop: 8, fontSize: 14, fontWeight: '600', color: '#111' },
  count: { fontSize: 12, color: '#777' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#111', marginBottom: 6 },
  emptySubtitle: { fontSize: 14, color: '#777', textAlign: 'center' },
});
