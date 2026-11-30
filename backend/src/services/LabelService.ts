import { AppDataSource } from '../config/database';
import { Label } from '../entities/Label';

const labelRepo = () => AppDataSource.getRepository(Label);

export class LabelService {
  static async getLabels(boardId: string) {
    return labelRepo().find({ where: { boardId } });
  }

  static async createLabel(boardId: string, name: string, color: string) {
    const label = labelRepo().create({ boardId, name, color });
    await labelRepo().save(label);
    return label;
  }

  static async updateLabel(boardId: string, labelId: string, data: { name?: string; color?: string }) {
    const label = await labelRepo().findOne({ where: { id: labelId, boardId } });
    if (!label) {
      const err: any = new Error('Label not found');
      err.status = 404;
      throw err;
    }
    Object.assign(label, data);
    await labelRepo().save(label);
    return label;
  }

  static async deleteLabel(boardId: string, labelId: string) {
    const label = await labelRepo().findOne({ where: { id: labelId, boardId } });
    if (!label) {
      const err: any = new Error('Label not found');
      err.status = 404;
      throw err;
    }
    await labelRepo().remove(label);
  }
}
