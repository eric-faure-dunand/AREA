import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from "@nestjs/common";
import { CurrentSession, SessionIdentity } from "../auth/auth.module";
import { SaveWorkflowDto } from "./dto/saveWorkflow.dto";
import { ValidateWorkflowDto } from "./dto/validateWorkflow.dto";
import { ValidationResultDto } from "./dto/validationResult.dto";
import { WorkflowDto } from "./dto/workflow.dto";
import { WorkflowIdDto } from "./dto/workflowId.dto";
import { WorkflowsService } from "./workflows.service";

@Controller("api/workflows")
export class WorkflowsController {
  constructor(private readonly workflows: WorkflowsService) {}

  @Post()
  @Header("Cache-Control", "no-store")
  create(
    @CurrentSession() session: SessionIdentity,
    @Body() input: SaveWorkflowDto,
  ): Promise<WorkflowDto> {
    return this.workflows.create(session.userId, input);
  }

  @Post("validate")
  @HttpCode(HttpStatus.OK)
  validate(@Body() input: ValidateWorkflowDto): ValidationResultDto {
    return this.workflows.validate(input.definition);
  }

  @Get(":id")
  @Header("Cache-Control", "no-store")
  get(
    @CurrentSession() session: SessionIdentity,
    @Param() params: WorkflowIdDto,
  ): Promise<WorkflowDto> {
    return this.workflows.get(session.userId, params.id);
  }
}
