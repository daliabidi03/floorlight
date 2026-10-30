package tn.esprit.floorlight.trading.application;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.trading.OrderActivity;
import tn.esprit.floorlight.trading.domain.Orders;
import tn.esprit.floorlight.trading.domain.OwnerOrderActivity;

@Service
class OrderActivityService implements OrderActivity {

    private final Orders orders;

    OrderActivityService(Orders orders) {
        this.orders = orders;
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, Activity> byOwner(Instant since) {
        return orders.activityByOwner(since).stream()
                .collect(Collectors.toMap(
                        OwnerOrderActivity::ownerId,
                        activity -> new Activity(activity.recentOrders(), activity.lastOrderAt())));
    }
}
