import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormsModule } from "@angular/forms";
import { Subject } from "rxjs";

import { JslibModule } from "@bitwarden/angular/jslib.module";
import { SearchModule } from "@bitwarden/components";

import { VaultPopupListTableService } from "../../../services/vault-popup-list-table.service";

/** The search field in the vault page's header. */
@Component({
  selector: "app-vault-search",
  // The bar it sits in is dark in both themes, so the field takes its colors from the dark one.
  host: { "[class.theme_dark]": "true" },
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, JslibModule, SearchModule],
  template: `
    <bit-search
      autocomplete="off"
      [placeholder]="'searchItemCount' | i18n: itemCount()"
      [ngModel]="text()"
      (ngModelChange)="input$.next($event)"
      appAutofocus
    ></bit-search>
  `,
})
export class VaultSearchComponent {
  readonly itemCount = input.required<number>();

  private readonly listTableService = inject(VaultPopupListTableService);

  protected readonly text = signal("");
  protected readonly input$ = new Subject<string>();

  constructor() {
    // Read as a signal: the shared observable replays the previous vault's text to a page rebuilt by
    // a vault switch, before it catches up.
    effect(() => this.text.set(this.listTableService.searchText()));

    this.listTableService.applyFilterOnInput(this.input$).pipe(takeUntilDestroyed()).subscribe();
  }
}
