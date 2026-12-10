import { googleApiFetch } from './googleApiClient';

export interface GoogleTaskList {
  id: string;
  title: string;
  updated?: string;
}

export interface GoogleTaskItem {
  id: string;
  title: string;
  notes?: string;
  status: 'needsAction' | 'completed';
  due?: string;
  completed?: string;
  updated?: string;
  webViewLink?: string;
}

export const googleTasksService = {
  /**
   * List all task lists for user
   */
  async listTaskLists(): Promise<GoogleTaskList[]> {
    const res = await googleApiFetch(
      'https://tasks.googleapis.com/tasks/v1/users/@me/lists',
      {},
      'Erro ao listar listas de tarefas do Google Tasks'
    );

    const data = await res.json();
    return data.items || [];
  },

  /**
   * Get or create a dedicated study task list
   */
  async getOrCreateStudyTaskList(): Promise<string> {
    const lists = await this.listTaskLists();
    const existing = lists.find((l) => l.title.includes('CIn/UFPE') || l.title.includes('Mentor-Core'));
    if (existing) return existing.id;

    try {
      const res = await googleApiFetch(
        'https://tasks.googleapis.com/tasks/v1/users/@me/lists',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: 'Mentor-Core · CIn/UFPE Estudos' }),
        },
        'Erro ao criar lista de tarefas do Google Tasks'
      );
      const created = await res.json();
      return created.id;
    } catch {
      // Fallback to default list if creation fails
      return '@default';
    }
  },

  /**
   * List tasks from a specific list
   */
  async listTasks(taskListId = '@default', showCompleted = true): Promise<GoogleTaskItem[]> {
    const params = new URLSearchParams({
      showCompleted: showCompleted ? 'true' : 'false',
      showHidden: 'true',
      maxResults: '50',
    });

    const res = await googleApiFetch(
      `https://tasks.googleapis.com/tasks/v1/lists/${taskListId}/tasks?${params.toString()}`,
      {},
      'Erro ao obter tarefas do Google Tasks'
    );

    const data = await res.json();
    return data.items || [];
  },

  /**
   * Create a new task in Google Tasks
   */
  async createTask(
    taskListId: string,
    taskData: {
      title: string;
      notes?: string;
      dueDate?: string; // YYYY-MM-DD
    }
  ): Promise<GoogleTaskItem> {
    const payload: any = {
      title: taskData.title,
    };

    if (taskData.notes) {
      payload.notes = taskData.notes;
    }

    if (taskData.dueDate) {
      // RFC 3339 timestamp
      payload.due = new Date(`${taskData.dueDate}T12:00:00Z`).toISOString();
    }

    const res = await googleApiFetch(
      `https://tasks.googleapis.com/tasks/v1/lists/${taskListId}/tasks`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      'Erro ao criar tarefa no Google Tasks'
    );

    return await res.json();
  },

  /**
   * Update task status (toggle between completed and needsAction)
   */
  async updateTaskStatus(
    taskListId: string,
    taskId: string,
    completed: boolean
  ): Promise<GoogleTaskItem> {
    const payload = {
      status: completed ? 'completed' : 'needsAction',
      completed: completed ? new Date().toISOString() : null,
    };

    const res = await googleApiFetch(
      `https://tasks.googleapis.com/tasks/v1/lists/${taskListId}/tasks/${taskId}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      'Erro ao atualizar status da tarefa no Google Tasks'
    );

    return await res.json();
  },

  /**
   * Delete task from Google Tasks (MUST be preceded by user confirmation)
   */
  async deleteTask(taskListId: string, taskId: string): Promise<void> {
    await googleApiFetch(
      `https://tasks.googleapis.com/tasks/v1/lists/${taskListId}/tasks/${taskId}`,
      { method: 'DELETE' },
      'Erro ao excluir tarefa no Google Tasks'
    );
  },
};
