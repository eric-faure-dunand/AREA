import { Component, inject, type OnInit, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { TranslatePipe, TranslateService } from "@ngx-translate/core";
import { type Catalogue, loadCatalogue, register, type RegisterError } from "./api";

type CatalogueEntry = Catalogue["services"][number]["actions"][number];

/** Page unique du PoC : inscription (W2, W3) et catalogue des services (W4, W5). */
@Component({
  selector: "app-root",
  imports: [FormsModule, TranslatePipe],
  templateUrl: "./app.html",
})
export class App implements OnInit {
  private readonly translate = inject(TranslateService);

  protected readonly catalogue = signal<Catalogue | null>(null);
  protected readonly catalogueFailed = signal(false);
  protected readonly result = signal<RegisterError | "OK" | null>(null);
  protected lang = "fr";
  protected email = "";
  protected password = "";

  async ngOnInit() {
    try {
      this.catalogue.set(await loadCatalogue());
    } catch {
      this.catalogueFailed.set(true);
    }
  }

  protected setLang(lang: string) {
    this.lang = lang;
    this.translate.use(lang);
    document.documentElement.lang = lang;
  }

  protected async onSubmit() {
    this.result.set((await register(this.email, this.password)) ?? "OK");
  }

  protected names(components: CatalogueEntry[]) {
    return components.map((c) => c.name).join(", ") || this.translate.instant("services.none");
  }
}
