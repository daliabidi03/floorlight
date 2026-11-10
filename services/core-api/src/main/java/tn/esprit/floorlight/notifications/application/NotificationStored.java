package tn.esprit.floorlight.notifications.application;

import tn.esprit.floorlight.notifications.domain.Notification;

/** Une notification vient d'être écrite : à pousser, et à envoyer par e-mail si demandé. */
record NotificationStored(Notification notification, boolean isMailed) {}
