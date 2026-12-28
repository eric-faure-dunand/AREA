import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import { and, eq } from "drizzle-orm";
import { workflows } from "../../db/schema";
import { INTERNAL_ERROR } from "../common/errors/internalError";
import { DatabaseService } from "../database/database.service";
import { SaveWorkflowDto } from "./dto/saveWorkflow.dto";
import { WorkflowDto } from "./dto/workflow.dto";

const WORKFLOW_NOT_FOUND = {
  code: "WORKFLOW_NOT_FOUND",
  message: "Workflow not found",
};

const WORKFLOW_COLUMNS = {
  id: workflows.id,
  name: workflows.name,
  enabled: workflows.enabled,
  definition: workflows.definition,
  updatedAt: workflows.updatedAt,
};

type WorkflowRow = Omit<WorkflowDto, "state">;

function toWorkflowDto(row: WorkflowRow): WorkflowDto {
  return { ...row, state: row.enabled ? "active" : "inactive" };
}

@Injectable()
export class WorkflowsService {
  constructor(private readonly databaseService: DatabaseService) {}

  /**
   * Enregistre la définition en un seul document ; le workflow est créé
   * désactivé. La réponse vient de la ligne écrite, donc de ce qui a été stocké.
   */
  async create(userId: string, input: SaveWorkflowDto): Promise<WorkflowDto> {
    let rows: WorkflowRow[];
    try {
      rows = await this.databaseService.db
        .insert(workflows)
        .values({ userId, name: input.name, definition: input.definition })
        .returning(WORKFLOW_COLUMNS);
    } catch {
      // Une erreur Drizzle peut contenir les valeurs de la requête.
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
    const row = rows.at(0);
    if (!row) {
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
    return toWorkflowDto(row);
  }

  /** Relit un workflow du compte ; celui d'un autre compte est introuvable. */
  async get(userId: string, workflowId: string): Promise<WorkflowDto> {
    let rows: WorkflowRow[];
    try {
      rows = await this.databaseService.db
        .select(WORKFLOW_COLUMNS)
        .from(workflows)
        .where(and(eq(workflows.id, workflowId), eq(workflows.userId, userId)));
    } catch {
      throw new InternalServerErrorException(INTERNAL_ERROR);
    }
    const row = rows.at(0);
    if (!row) {
      throw new NotFoundException(WORKFLOW_NOT_FOUND);
    }
    return toWorkflowDto(row);
  }
}
