package io.github.jaumepuig98.quire;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(QuireFilesPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
