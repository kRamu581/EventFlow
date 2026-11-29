package com.eventflow.service.hold;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Slf4j
@Component
public class HoldExpirationWorker {

    private final HoldService holdService;

    @Autowired
    public HoldExpirationWorker(HoldService holdService) {
        this.holdService = holdService;
    }

    @Scheduled(fixedRateString = "${eventflow.hold.cleanup-rate-ms:10000}")
    public void sweepExpiredHolds() {
        try {
            int released = holdService.releaseExpiredHolds();
            if (released > 0) {
                log.info("HoldExpirationWorker released {} expired hold(s)", released);
            }
        } catch (Exception e) {
            log.error("Error during scheduled hold expiration sweep: {}", e.getMessage(), e);
        }
    }
}
