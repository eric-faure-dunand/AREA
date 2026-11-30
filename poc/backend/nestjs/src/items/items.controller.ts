import { Body, Controller, Get, Post } from "@nestjs/common";
import { CreateItemDto } from "./create-item.dto";
import { Item } from "./item";
import { ItemsService } from "./items.service";

/** Routes HTTP de /items. Ne contient pas de logique métier. */
@Controller("items")
export class ItemsController {
  constructor(private readonly items: ItemsService) {}

  @Get()
  list(): Item[] {
    return this.items.list();
  }

  @Post()
  create(@Body() body: CreateItemDto): Item {
    return this.items.create(body.name);
  }
}
