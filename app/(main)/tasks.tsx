// app/(main)/tasks.tsx
// Task manager – with Bearer‑token auth via useAuth()

import { AppText } from '@/components/AppText';
import { useAuth } from '@/contexts/AuthContext';
import { Feather, MaterialIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import React, { useState } from 'react';
import {
  Dimensions,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  StatusBar,
  StyleSheet,
  TextInput,
  View
} from 'react-native';

import Modal from 'react-native-modal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

/* ------------------------------------------------------------------
   Types & helpers
-------------------------------------------------------------------*/
interface Task {
  _id: string;
  title: string;
  description: string;
  status: 'pending' | 'completed';
  dueDate: string;
}

const API_BASE = process.env.EXPO_PUBLIC_API_BASE;

const fetchTasks = async (token: string | null): Promise<Task[]> => {
  if (!token) throw new Error('No authentication token');

  const res = await fetch(`${API_BASE}/api/tasks/getTasks`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
  });

  if (!res.ok) {
    const error = await res.text();
    throw new Error(`Failed to load tasks: ${res.status} ${error}`);
  }

  const json = await res.json();
  return json.task || [];
};

const createTask = async (
  token: string | null,
  payload: Omit<Task, '_id' | 'status'>,
) => {
  if (!token) throw new Error('No authentication token');

  const res = await fetch(`${API_BASE}/api/tasks/createTasks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ ...payload, status: 'pending' }),
  });

  if (!res.ok) {
    const error = await res.text();
    throw new Error(`Failed to create task: ${res.status} ${error}`);
  }

  return res.json();
};

// const updateTask = async (
//   token: string | null,
//   id: string,
//   payload: Partial<Task>,
// ) => {
//   if (!token) throw new Error('No authentication token');

//   const res = await fetch(`${API_BASE}/api/tasks/updateTasks/${id}`, {
//     method: 'PATCH',
//     headers: {
//       'Content-Type': 'application/json',
//       Authorization: `Bearer ${token}`
//     },
//     body: JSON.stringify(payload),
//   });

//   if (!res.ok) {
//     const error = await res.text();
//     throw new Error(`Failed to update task: ${res.status} ${error}`);
//   }

//   return res.json();
// };

const updateTask = async (
  token: string | null,
  id: string,
  payload: Partial<Task>,
) => {
  const res = await fetch(`${API_BASE}/api/tasks/updateTasks/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to update task');
  return res.json();
};

const deleteTask = async (token: string | null, id: string) => {
  if (!token) throw new Error('No authentication token');

  const res = await fetch(`${API_BASE}/api/tasks/deleteTasks/${id}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
  });

  if (!res.ok) {
    const error = await res.text();
    throw new Error(`Failed to delete task: ${res.status} ${error}`);
  }

  return true;
};

/* ------------------------------------------------------------------
   Component
-------------------------------------------------------------------*/
export default function TaskScreen() {
  const { token } = useAuth();
  const { top, bottom } = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { width } = Dimensions.get('window');
  const isWeb = Platform.OS === 'web';
  const isLargeScreen = width >= 768;

  /* ---------------------- React Query hooks --------------------- */
  const {
    data: tasks = [],
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ['tasks', token],
    queryFn: () => fetchTasks(token),
    enabled: !!token,
  });

  const addMut = useMutation({
    mutationFn: (payload: Omit<Task, '_id' | 'status'>) => createTask(token, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      Toast.show({ type: 'success', text1: 'Task added successfully' });
    },
    onError: (error: Error) => {
      Toast.show({ type: 'error', text1: 'Error adding task', text2: error.message });
    }
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<Task> }) =>
      updateTask(token, id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      Toast.show({ type: 'success', text1: 'Task updated' });
    },
    onError: (error: Error) => {
      Toast.show({ type: 'error', text1: 'Error updating task', text2: error.message });
    }
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteTask(token, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      Toast.show({ type: 'success', text1: 'Task deleted' });
    },
    onError: (error: Error) => {
      Toast.show({ type: 'error', text1: 'Error deleting task', text2: error.message });
    }
  });

  const getDueStatus = (dueDate: string, status: Task['status']) => {
    if (!dueDate) return 'No due date';

    const due = parseISO(dueDate);
    const today = new Date();
    const diff = differenceInCalendarDays(due, today);

    if (status === 'completed') return `Completed • ${format(due, 'MMM d, yyyy')}`;
    if (diff > 0) return `Due in ${diff} day${diff > 1 ? 's' : ''}`;
    if (diff === 0) return 'Due today';
    return `Overdue by ${Math.abs(diff)} day${Math.abs(diff) > 1 ? 's' : ''}`;
  };

  const getDueStatusColor = (dueDate: string, status: Task['status']) => {
    if (status === 'completed') return '#27ae60';
    if (!dueDate) return '#95a5a6';

    const due = parseISO(dueDate);
    const today = new Date();
    const diff = differenceInCalendarDays(due, today);

    if (diff < 0) return '#e74c3c'; // Overdue - red
    if (diff === 0) return '#f39c12'; // Due today - orange
    if (diff <= 2) return '#f39c12'; // Due in 1-2 days - orange
    return '#3498db'; // Future due date - blue
  };

  /* ------------------------ local state ------------------------- */
  const [sheetVisible, setSheetVisible] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    dueDate: ''
  });
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const resetForm = () => setForm({ title: '', description: '', dueDate: '' });

  const openSheetForNew = () => {
    resetForm();
    setEditing(null);
    setSheetVisible(true);
  };

  const openSheetForEdit = (t: Task) => {
    setEditing(t);
    setForm({
      title: t.title,
      description: t.description,
      dueDate: t.dueDate ? t.dueDate.slice(0, 10) : ''
    });
    setSheetVisible(true);
  };

  const closeSheet = () => {
    setSheetVisible(false);
    setShowDatePicker(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const saveTask = () => {
    if (!form.title.trim()) {
      Toast.show({ type: 'error', text1: 'Title is required' });
      return;
    }

    if (editing) {
      updateMut.mutate({ id: editing._id, payload: { ...form } });
    } else {
      addMut.mutate(form);
    }
    closeSheet();
  };

  const renderTask = ({ item }: { item: Task }) => (
    <Pressable
      style={[
        styles.card,
        item.status === 'completed' && styles.cardDone,
        isLargeScreen && styles.cardWeb
      ]}
      onPress={() => openSheetForEdit(item)}
    >
      <View style={styles.cardLeft}>
        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            updateMut.mutate({
              id: item._id,
              payload: {
                status: item.status === 'completed' ? 'pending' : 'completed'
              }
            });
          }}
          style={styles.checkbox}
        >
          <Feather
            name={item.status === 'completed' ? 'check-circle' : 'circle'}
            size={22}
            color={item.status === 'completed' ? '#27ae60' : '#95a5a6'}
          />
        </Pressable>

        <View style={styles.cardTextBox}>
          <AppText
            style={[
              styles.cardTitle,
              item.status === 'completed' && styles.cardTitleDone
            ]}
            numberOfLines={1}
          >
            {item.title}
          </AppText>

          {item.description ? (
            <AppText
              style={styles.cardDesc}
              numberOfLines={2}
            >
              {item.description}
            </AppText>
          ) : null}

          <AppText
            style={[
              styles.cardDue,
              { color: getDueStatusColor(item.dueDate, item.status) }
            ]}
          >
            {getDueStatus(item.dueDate, item.status)}
          </AppText>
        </View>
      </View>

      <Pressable
        onPress={(e) => {
          e.stopPropagation();
          deleteMut.mutate(item._id);
        }}
        style={styles.deleteButton}
      >
        <MaterialIcons name="delete-outline" size={22} color="#e74c3c" />
      </Pressable>
    </Pressable>
  );

  if (isLoading && !refreshing) {
    return (
      <View style={[styles.screen, { paddingTop: top + 8 }]}>
        <View style={styles.loadingContainer}>
          <AppText>Loading tasks...</AppText>
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.screen, { paddingTop: top + 8 }]}>
        <View style={styles.errorContainer}>
          <MaterialIcons name="error-outline" size={48} color="#e74c3c" />
          <AppText style={styles.errorText}>Failed to load tasks</AppText>
          <AppText style={styles.errorSubText}>{error.message}</AppText>
          <Pressable style={styles.retryButton} onPress={() => refetch()}>
            <AppText style={styles.retryText}>Try Again</AppText>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: top + 8 }]}>
      <StatusBar barStyle="dark-content" />

      <View style={[styles.header, isWeb && styles.headerWeb]}>
        <AppText style={styles.heading}>Your Tasks</AppText>
        <AppText style={styles.subtitle}>
          {tasks.length} task{tasks.length !== 1 ? 's' : ''}
        </AppText>
      </View>

      <FlatList
        data={tasks}
        keyExtractor={(item) => item._id}
        renderItem={renderTask}
        contentContainerStyle={[
          styles.listContent,
          isLargeScreen && styles.listContentWeb
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#27ae60']}
            tintColor="#27ae60"
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Feather name="check-circle" size={48} color="#bdc3c7" />
            <AppText style={styles.emptyText}>No tasks yet</AppText>
            <AppText style={styles.emptySubText}>
              Add a task to get started
            </AppText>
          </View>
        }
        numColumns={isLargeScreen ? 2 : 1}
        key={isLargeScreen ? 'web' : 'mobile'}
      />

      {/* FAB */}
      <Pressable
        style={[
          styles.fab,
          { bottom: bottom + 20, right: isWeb ? 'auto' : 24 },
          isWeb && styles.fabWeb
        ]}
        onPress={openSheetForNew}
      >
        <Feather name="plus" size={24} color="#fff" />
      </Pressable>

      {/* Bottom sheet / Modal */}
      <Modal
        isVisible={sheetVisible}
        onBackdropPress={closeSheet}
        onSwipeComplete={closeSheet}
        swipeDirection="down"
        style={styles.modal}
        avoidKeyboard={true}
        backdropTransitionOutTiming={0}
        deviceWidth={Dimensions.get('window').width}
        deviceHeight={Dimensions.get('window').height}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardAvoid}
        >
          <View style={[styles.sheet, isWeb && styles.sheetWeb]}>
            <View style={styles.handle} />
            <AppText style={styles.sheetTitle}>
              {editing ? 'Edit Task' : 'New Task'}
            </AppText>

            <TextInput
              style={styles.input}
              placeholder="Task title*"
              placeholderTextColor="#95a5a6"
              value={form.title}
              onChangeText={(t) => setForm({ ...form, title: t })}
              maxLength={100}
            />

            <TextInput
              style={[styles.input, styles.multiline]}
              placeholder="Description (optional)"
              placeholderTextColor="#95a5a6"
              multiline
              value={form.description}
              onChangeText={(t) => setForm({ ...form, description: t })}
              maxLength={500}
            />

            <Pressable
              onPress={() => setShowDatePicker(true)}
              style={styles.dateInput}
            >
              <AppText style={form.dueDate ? styles.dateText : styles.placeholderText}>
                {form.dueDate ? format(new Date(form.dueDate), 'MMM d, yyyy') : 'Select due date (optional)'}
              </AppText>
              <Feather name="calendar" size={20} color="#95a5a6" />
            </Pressable>

            {showDatePicker && Platform.OS !== 'web' && (
              <DateTimePicker
                value={form.dueDate ? new Date(form.dueDate) : new Date()}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                minimumDate={new Date()}
                onChange={(event, selectedDate) => {
                  if (Platform.OS === 'android') {
                    setShowDatePicker(false);
                  }
                  if (selectedDate) {
                    const iso = selectedDate.toISOString().slice(0, 10);
                    setForm({ ...form, dueDate: iso });
                  }
                }}
              />
            )}

            {showDatePicker && Platform.OS === 'web' && (
              <input
                type="date"
                value={form.dueDate}
                min={new Date().toISOString().split('T')[0]}
                onChange={(e) => {
                  setForm({ ...form, dueDate: e.target.value });
                  setShowDatePicker(false);
                }}
                style={{
                  marginBottom: 16,
                  padding: 12,
                  borderRadius: 8,
                  border: '1px solid #e9ecef',
                  fontSize: 16,
                }}
              />
            )}

            <View style={styles.buttonRow}>
              <Pressable
                style={[styles.button, styles.cancelButton]}
                onPress={closeSheet}
              >
                <AppText style={styles.cancelText}>Cancel</AppText>
              </Pressable>

              <Pressable
                style={[styles.button, styles.saveButton]}
                onPress={saveTask}
                disabled={addMut.isPending || updateMut.isPending}
              >
                <AppText style={styles.saveText}>
                  {editing ? 'Update' : 'Create'}
                </AppText>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const CARD_RAD = 12;
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F8F9FA'
  },
  header: {
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  headerWeb: {
    maxWidth: 1200,
    alignSelf: 'center',
    width: '100%',
  },
  heading: {
    fontSize: 28,
    fontWeight: '700',
    color: '#2c3e50',
    marginBottom: 4
  },
  subtitle: {
    fontSize: 14,
    color: '#7f8c8d',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 100
  },
  listContentWeb: {
    maxWidth: 1200,
    alignSelf: 'center',
    width: '100%',
  },
  /* card */
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: CARD_RAD,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  cardWeb: {
    width: '48%',
    margin: '1%',
  },
  cardDone: {
    opacity: 0.7
  },
  cardLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1
  },
  checkbox: {
    padding: 4,
    marginRight: 12,
  },
  cardTextBox: {
    flex: 1
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2c3e50',
    marginBottom: 4
  },
  cardTitleDone: {
    textDecorationLine: 'line-through',
    color: '#95a5a6',
  },
  cardDesc: {
    fontSize: 14,
    color: '#7f8c8d',
    marginBottom: 6,
    lineHeight: 20
  },
  cardDue: {
    fontSize: 12,
    fontWeight: '500',
  },
  deleteButton: {
    padding: 8,
    marginLeft: 8,
  },
  /* FAB */
  fab: {
    position: 'absolute',
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#27ae60',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  fabWeb: {
    left: '50%',
    marginLeft: -28,
  },
  /* modal / sheet */
  modal: {
    justifyContent: 'flex-end',
    margin: 0
  },
  keyboardAvoid: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 40,
    maxHeight: '90%',
  },
  sheetWeb: {
    maxWidth: 600,
    alignSelf: 'center',
    width: '100%',
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#ddd',
    marginVertical: 8
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    marginVertical: 16,
    color: '#2c3e50'
  },
  input: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    fontSize: 16,
    color: '#2c3e50',
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  multiline: {
    height: 100,
    textAlignVertical: 'top'
  },
  dateInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  dateText: {
    color: '#2c3e50',
    fontSize: 16,
  },
  placeholderText: {
    color: '#95a5a6',
    fontSize: 16,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  saveButton: {
    backgroundColor: '#27ae60',
  },
  cancelText: {
    color: '#2c3e50',
    fontWeight: '600',
    fontSize: 16,
  },
  saveText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
  /* Loading & Error states */
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  errorText: {
    fontSize: 18,
    color: '#e74c3c',
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  errorSubText: {
    fontSize: 14,
    color: '#7f8c8d',
    textAlign: 'center',
    marginBottom: 24,
  },
  retryButton: {
    backgroundColor: '#27ae60',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryText: {
    color: '#fff',
    fontWeight: '600',
  },
  emptyContainer: {
    padding: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 18,
    color: '#7f8c8d',
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubText: {
    fontSize: 14,
    color: '#bdc3c7',
    textAlign: 'center',
  },
});