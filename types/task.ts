export type Task = {
  id: string;
  title: string;
  isCompleted: boolean;
  createdAt: Date;
};

export type CreateTaskInput = {
  title: string;
};
