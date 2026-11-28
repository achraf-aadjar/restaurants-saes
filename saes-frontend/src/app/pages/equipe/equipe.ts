import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth.service';
import { sectionsDe } from '../../core/navigation';

@Component({
  selector: 'app-equipe',
  imports: [RouterLink],
  templateUrl: './equipe.html',
  styleUrl: './equipe.scss',
})
export class Equipe {
  private readonly auth = inject(AuthService);
  protected readonly sections = computed(() => sectionsDe(this.auth.utilisateur()));
}
