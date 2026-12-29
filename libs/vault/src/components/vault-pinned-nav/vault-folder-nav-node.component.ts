import { NgTemplateOutlet } from "@angular/common";
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
} from "@angular/core";
import { isActive, Router } from "@angular/router";

import { Organization } from "@bitwarden/common/admin-console/models/domain/organization";
import {
  HoverRevealContainerDirective,
  HoverRevealDirective,
  NavGroupComponent,
  NavigationModule,
} from "@bitwarden/components";

import { EXACT_PATH } from "../../routing/exact-path";
import { CollectionOptionsMenuComponent } from "../collection-options-menu";

import { FolderNavNode } from "./folder-nav-nodes";

/**
 * One folder in the side nav, shared or the user's own: a group with a chevron when folders are
 * nested beneath it, a plain item otherwise.
 *
 * A component of its own, rather than a recursive template, so every level is created inside the
 * group above it. The nav items find their parent group, and so their indent, through injection,
 * and a template resolves that from where it is declared rather than from where it is rendered.
 */
@Component({
  selector: "vault-folder-nav-node",
  templateUrl: "./vault-folder-nav-node.component.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    NavigationModule,
    CollectionOptionsMenuComponent,
    HoverRevealContainerDirective,
    HoverRevealDirective,
  ],
})
export class VaultFolderNavNodeComponent {
  readonly node = input.required<FolderNavNode>();

  /** The shared folder's organization; `undefined` while the organization list is still loading. */
  readonly organization = input<Organization | undefined>(undefined);

  private readonly router = inject(Router);
  private readonly parentGroup = inject(NavGroupComponent, { optional: true });

  /**
   * Whether this folder's own page is in view. An open group hides the active styles of its row, so
   * the group is told to keep them while its folder is the page in view.
   */
  protected readonly active = computed(() =>
    isActive(this.router.createUrlTree(this.node().route), this.router, EXACT_PATH)(),
  );

  constructor() {
    // Opens every group above the folder in view, which would otherwise have no entry to light.
    effect(() => {
      if (this.active()) {
        untracked(() => this.parentGroup?.setOpen(true));
      }
    });
  }
}
