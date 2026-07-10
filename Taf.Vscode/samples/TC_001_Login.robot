*** Settings ***
    Documentation        验证合法用户登录流程
    Library        UDS
    Library        CAN

*** Variables ***

*** Test Cases ***
用户登录验证
    [Tags]    smoke    P0
    [Documentation]    验证合法用户登录流程
    [Setup]    Log    准备测试环境
    [Teardown]    Log    清理测试环境
    Clear DTC    
    Clear DTC
    Read Variable    ${XCP.Engine.CoolantTemp}
    Read DTC    
    Diagnostic Session Control    0x03
    Diagnostic Session Control    0x03
    Diagnostic Session Control    0x03
    Write Variable    ${XCP.Engine.IgnitionAngle}    0
    Write Variable    ${XCP.Engine.FuelMap}    0
    Read Variable    ${XCP.Engine.EngSpeed}
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.EngineMsg}    ${CAN.Gateway.EngineMsg.EngineTemp}    > 0
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.EngineMsg}    ${CAN.Gateway.EngineMsg.EngineTemp}    > 0
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.EngineMsg}    ${CAN.Gateway.EngineMsg.EngineSpeed}    > 0
    Run Keyword If    ${condition}    Log    matched
    Should Be True    ${condition}
    Should Be Equal    ${actual}    ${expected}
    Log    message
    Log    开始登录测试
    IF    ${GATEWAY_READY} == True
        Assert Signal    EngineSpeed    > 0
        Log    Gateway ready
    END
    FOR    ${i}    IN RANGE    3
        Log    Retry ${i}
    END
    Should Be Equal    ${LOGIN_OK}    ${TRUE}
    Fail    演示失败高亮（Simulate Run 在此停止）

*** Keywords ***
