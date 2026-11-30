import { AppDataSource } from '../config/database';
import { Checklist } from '../entities/Checklist';
import { ChecklistItem } from '../entities/ChecklistItem';

const checklistRepo = () => AppDataSource.getRepository(Checklist);
const itemRepo = () => AppDataSource.getRepository(ChecklistItem);

export class ChecklistService {
  static async createChecklist(cardId: string, title: string) {
    const maxPos = await checklistRepo()
      .createQueryBuilder('cl')
      .select('COALESCE(MAX(cl.position), -1)', 'maxPos')
      .where('cl.cardId = :cardId', { cardId })
      .getRawOne();

    const position = (maxPos?.maxPos ?? -1) + 1;
    const checklist = checklistRepo().create({ cardId, title, position });
    await checklistRepo().save(checklist);
    return checklistRepo().findOne({
      where: { id: checklist.id },
      relations: ['items'],
    });
  }

  static async updateChecklist(checklistId: string, title: string) {
    const checklist = await checklistRepo().findOne({ where: { id: checklistId } });
    if (!checklist) {
      const err: any = new Error('Checklist not found');
      err.status = 404;
      throw err;
    }
    checklist.title = title;
    await checklistRepo().save(checklist);
    return checklist;
  }

  static async deleteChecklist(checklistId: string) {
    const checklist = await checklistRepo().findOne({ where: { id: checklistId } });
    if (!checklist) {
      const err: any = new Error('Checklist not found');
      err.status = 404;
      throw err;
    }
    await checklistRepo().remove(checklist);
  }

  static async createItem(checklistId: string, title: string) {
    const maxPos = await itemRepo()
      .createQueryBuilder('item')
      .select('COALESCE(MAX(item.position), -1)', 'maxPos')
      .where('item.checklistId = :checklistId', { checklistId })
      .getRawOne();

    const position = (maxPos?.maxPos ?? -1) + 1;
    const item = itemRepo().create({ checklistId, title, position });
    await itemRepo().save(item);
    return item;
  }

  static async updateItem(itemId: string, data: { title?: string; isCompleted?: boolean }) {
    const item = await itemRepo().findOne({ where: { id: itemId } });
    if (!item) {
      const err: any = new Error('Checklist item not found');
      err.status = 404;
      throw err;
    }
    Object.assign(item, data);
    await itemRepo().save(item);
    return item;
  }

  static async deleteItem(itemId: string) {
    const item = await itemRepo().findOne({ where: { id: itemId } });
    if (!item) {
      const err: any = new Error('Checklist item not found');
      err.status = 404;
      throw err;
    }
    await itemRepo().remove(item);
  }

  static async getChecklistCardId(checklistId: string): Promise<string> {
    const checklist = await checklistRepo().findOne({ where: { id: checklistId } });
    if (!checklist) {
      const err: any = new Error('Checklist not found');
      err.status = 404;
      throw err;
    }
    return checklist.cardId;
  }

  static async getItemCardId(itemId: string): Promise<string> {
    const item = await itemRepo().findOne({
      where: { id: itemId },
      relations: ['checklist'],
    });
    if (!item) {
      const err: any = new Error('Checklist item not found');
      err.status = 404;
      throw err;
    }
    return item.checklist.cardId;
  }
}
