*** Settings ***
    Documentation        验证合法用户登录流程
    Library        XCP

*** Variables ***

*** Test Cases ***
用户登录验证
    [Tags]    smoke    P0
    [Documentation]    验证合法用户登录流程
    [Setup]    Run Keywords    Log    New step    AND    IF    ${condition}    AND    Log    New step    AND    Log    New step    AND    END    AND    Log    准备测试环境
    [Teardown]    Log    清理测试环境
    Diagnostic Session Control    0x03
    Diagnostic Session Control    0x03
    Write Variable    ${XCP.Engine.FuelMap}    0
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.EngineMsg}    ${CAN.Gateway.EngineMsg.EngineTemp}    > 0
    Read Variable    ${XCP.Engine.CoolantTemp}1
    Read DTC    
    Read Variable    ${XCP.Engine.EngSpeed}
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.EngineMsg}    ${CAN.Gateway.EngineMsg.EngineSpeed}    > 0
    Run Keyword If    ${condition}    Log    matched
    Should Be True    ${condition}
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.EngineMsg}    ${CAN.Gateway.EngineMsg.EngineTemp}    > 0
    Write Variable    ${XCP.Engine.IgnitionAngle}    0
    Log    message
    Should Be Equal    ${actual}    ${expected}
    IF    ${GATEWAY_READY} == True
        Assert Signal    EngineSpeed    > 0
        Log    Gateway ready
    END
    Diagnostic Session Control    0x03
    Should Be Equal    ${LOGIN_OK}    ${TRUE}
    Log    开始登录测试
    Fail    message
    Should Be True    ${condition}
    Should Be True    ${condition}
    Should Be True    ${condition}
    Should Be True    ${condition}
    FOR    ${i}    IN RANGE    3
        Log    Retry ${i}
        Set Variable    ${value}
    END
    Fail    演示失败高亮（Simulate Run 在此停止）
    FOR    ${i}    IN RANGE    3
        Read DTC    
        Security Access    0x01
    END
    Should Be True    ${condition}
    IF    ${condition}
    END

*** Keywords ***
