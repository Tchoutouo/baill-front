import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MessagesService } from '../../commun/messages.service';

/** La zone des messages brefs, lue par les lecteurs d'écran ; au-dessus de la barre du bas sur téléphone. */
@Component({
  selector: 'bn-messages',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="messages" role="status" aria-live="polite">
      @for (m of service.messages(); track m.id) {
        <p class="message" [class.erreur]="m.type === 'erreur'">{{ m.texte }}</p>
      }
    </div>
  `,
  styles: `
    .messages {
      position: fixed;
      left: 50%;
      bottom: 24px;
      transform: translateX(-50%);
      z-index: 30;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      width: max-content;
      max-width: calc(100vw - 32px);
      pointer-events: none;
    }
    .message {
      margin: 0;
      background: var(--ink);
      color: #fff;
      font-size: 14.5px;
      font-weight: 600;
      padding: 10px 16px;
      border-radius: 12px;
      box-shadow: var(--ombre);
    }
    .message.erreur {
      background: var(--red);
    }
    @media (max-width: 899.98px) {
      .messages {
        bottom: calc(66px + 12px + env(safe-area-inset-bottom));
      }
    }
  `,
})
export class Messages {
  protected readonly service = inject(MessagesService);
}
